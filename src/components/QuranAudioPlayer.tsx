import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Headphones,
  List,
  MoreVertical,
  Pause,
  Play,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type { UrduTranslationId } from '../types';
import {
  URDU_TRANSLATIONS,
  fetchSurahList,
  fetchSurahWithAudio,
  type QuranAyahItem,
  type SurahBundle,
  type SurahMeta,
} from '../utils/quranApi';
import {
  TRANSLATION_LANGUAGES,
  buildPlaybackTracks,
  buildVerseAudioUrl,
  getArabicVoices,
  getPreferredVoiceForLanguage,
  getTextEdition,
  getTextLanguage,
  getTranslationVoices,
  getVoice,
} from '../utils/quranLanguages';
import {
  QURAN_ARABIC_FONTS,
  getQuranArabicFontCss,
  loadQuranPrefs,
  saveQuranPrefs,
} from '../utils/quranPrefs';
import { preloadQariUrlsOffline } from '../utils/voiceEngine';

interface QuranAudioPlayerProps {
  initialSurahNumber: number;
  initialAyahNumber?: number;
  urduTranslation: UrduTranslationId;
  offlineOnlyAudio: boolean;
  onUpdateUrduTranslation: (id: UrduTranslationId) => void;
  onUpdateAdvanceBookmark: (surahNumber: number, ayahNumber: number) => void;
}

const LAST_SURAH_KEY = 'arooj_last_surah_v1';

const QUICK_LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'ur', label: 'Urdu · اردو' },
  { id: 'bn', label: 'Bengali' },
  { id: 'fil', label: 'Filipino' },
  { id: 'zh', label: 'Chinese' },
];

const CORS_AUDIO_HOSTS = new Set([
  'everyayah.com',
  'cdn.mp3quran.net',
  'd.quranenc.com',
  'archive.org',
]);

function voiceLabel(voiceId: string): string {
  return getVoice(voiceId)?.label ?? voiceId;
}

function isCacheableAudioUrl(url: string): boolean {
  try {
    const u = new URL(url, window.location.href);
    return u.origin === window.location.origin || CORS_AUDIO_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

const selectClass =
  'mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-2.5 py-2 text-xs text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer';
const chipClass =
  'rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors';

/**
 * Full 114-Surah Quran audio player ported from the MyDesk reference with all
 * voice, translation, font and playback settings, adapted to Arooj Qaida styling.
 */
export const QuranAudioPlayer: React.FC<QuranAudioPlayerProps> = ({
  initialSurahNumber,
  initialAyahNumber,
  urduTranslation,
  offlineOnlyAudio,
  onUpdateUrduTranslation,
  onUpdateAdvanceBookmark,
}) => {
  const [initialPrefs] = useState(loadQuranPrefs);
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [surahSearch, setSurahSearch] = useState('');
  const [showSurahSidebar, setShowSurahSidebar] = useState(true);
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(LAST_SURAH_KEY));
      if (saved >= 1 && saved <= 114) return initialSurahNumber || saved;
    } catch {
      // ignore
    }
    return initialSurahNumber >= 1 && initialSurahNumber <= 114 ? initialSurahNumber : 1;
  });
  const [bundle, setBundle] = useState<SurahBundle | null>(null);
  const [loadingSurahs, setLoadingSurahs] = useState(true);
  const [loadingBundle, setLoadingBundle] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [arabicVoiceId, setArabicVoiceId] = useState(initialPrefs.arabicVoiceId);
  const [translationVoiceId, setTranslationVoiceId] = useState(
    initialPrefs.translationVoiceId
  );
  const [withTranslation, setWithTranslation] = useState(initialPrefs.withTranslation);
  const [textLanguage, setTextLanguage] = useState(initialPrefs.textLanguage);
  const [textEdition, setTextEdition] = useState(initialPrefs.textEdition);
  const [showTranslationText, setShowTranslationText] = useState(
    initialPrefs.showTranslationText
  );
  const [autoAdvance, setAutoAdvance] = useState(initialPrefs.autoAdvance);
  const [continueAllSurahs, setContinueAllSurahs] = useState(
    initialPrefs.continueAllSurahs
  );
  const [arabicFontId, setArabicFontId] = useState(initialPrefs.arabicFontId);
  const [repeatTarget, setRepeatTarget] = useState<1 | 3 | 5>(1);
  const [repeatDone, setRepeatDone] = useState(0);
  const [ayahMenuIdx, setAyahMenuIdx] = useState<number | null>(null);

  const [activeAyahIdx, setActiveAyahIdx] = useState(
    Math.max(0, (initialAyahNumber ?? 1) - 1)
  );
  const [activeTrack, setActiveTrack] = useState<string>(initialPrefs.arabicVoiceId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [cachingState, setCachingState] = useState({
    active: false,
    done: 0,
    total: 0,
    msg: '',
  });

  const prevUrduTranslationRef = useRef(urduTranslation);
  const audioRef = useRef<HTMLAudioElement>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const usedFallbackRef = useRef(false);
  const shouldPlayRef = useRef(false);
  const isTransitioningRef = useRef(false);
  const singleAyahRef = useRef(false);
  const pendingAutoPlayRef = useRef(false);
  const ayahRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const repeatTargetRef = useRef(repeatTarget);
  const repeatDoneRef = useRef(0);

  const bundleRef = useRef<SurahBundle | null>(null);
  const selectedSurahNumRef = useRef(selectedSurahNum);
  const activeAyahIdxRef = useRef(activeAyahIdx);
  const activeTrackRef = useRef<string>(activeTrack);
  const autoAdvanceRef = useRef(autoAdvance);
  const continueAllSurahsRef = useRef(continueAllSurahs);
  const activeTracks = useMemo(
    () => buildPlaybackTracks(arabicVoiceId, translationVoiceId, withTranslation),
    [arabicVoiceId, translationVoiceId, withTranslation]
  );
  const activeTracksRef = useRef(activeTracks);

  bundleRef.current = bundle;
  selectedSurahNumRef.current = selectedSurahNum;
  activeAyahIdxRef.current = activeAyahIdx;
  activeTrackRef.current = activeTrack;
  autoAdvanceRef.current = autoAdvance;
  continueAllSurahsRef.current = continueAllSurahs;
  activeTracksRef.current = activeTracks;
  repeatTargetRef.current = repeatTarget;

  useEffect(() => {
    saveQuranPrefs({
      arabicVoiceId,
      translationVoiceId,
      withTranslation,
      textLanguage,
      textEdition,
      showTranslationText,
      autoAdvance,
      continueAllSurahs,
      arabicFontId,
    });
  }, [
    arabicVoiceId,
    translationVoiceId,
    withTranslation,
    textLanguage,
    textEdition,
    showTranslationText,
    autoAdvance,
    continueAllSurahs,
    arabicFontId,
  ]);

  const textLang = useMemo(() => getTextLanguage(textLanguage), [textLanguage]);
  const selectedEdition = useMemo(() => getTextEdition(textEdition), [textEdition]);
  const spokenVoiceForLang = useMemo(
    () => getPreferredVoiceForLanguage(textLanguage),
    [textLanguage]
  );
  const arabicFontCss = useMemo(() => getQuranArabicFontCss(arabicFontId), [arabicFontId]);

  // Explicit Urdu translator selection in Settings also switches playback to Urdu
  useEffect(() => {
    if (prevUrduTranslationRef.current !== urduTranslation) {
      prevUrduTranslationRef.current = urduTranslation;
      setArabicVoiceId('ar.alafasy');
      setTranslationVoiceId('ur.khan');
      setWithTranslation(true);
      setTextLanguage('ur');
      setTextEdition(
        getTextLanguage('ur').editions.some((e) => e.id === urduTranslation)
          ? urduTranslation
          : 'ur.jawadi'
      );
      setShowTranslationText(true);
    }
  }, [urduTranslation]);

  // Load 114 Surah index (cached locally after first fetch)
  useEffect(() => {
    let active = true;
    setLoadingSurahs(true);
    fetchSurahList()
      .then((list) => {
        if (active) setSurahs(list);
      })
      .catch(() => {
        if (active) setError('Could not load the 114-Surah list. Connect once to cache it.');
      })
      .finally(() => {
        if (active) setLoadingSurahs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load selected Surah text + audio URLs (localStorage cache first, so offline works)
  useEffect(() => {
    let active = true;
    setLoadingBundle(true);
    setError(null);
    setAudioError(null);
    setIsPlaying(false);
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    singleAyahRef.current = false;
    repeatDoneRef.current = 0;
    setRepeatDone(0);
    audioRef.current?.pause();
    if (audioRef.current) audioRef.current.removeAttribute('src');
    const firstTrack = activeTracksRef.current[0];
    setActiveAyahIdx(0);
    setActiveTrack(firstTrack);
    activeAyahIdxRef.current = 0;
    activeTrackRef.current = firstTrack;

    try {
      window.localStorage.setItem(LAST_SURAH_KEY, String(selectedSurahNum));
    } catch {
      // ignore
    }

    fetchSurahWithAudio(selectedSurahNum, textEdition)
      .then((data) => {
        if (!active) return;
        setBundle(data);
        const startIdx =
          selectedSurahNum === initialSurahNumber && initialAyahNumber
            ? Math.min(data.ayahs.length - 1, Math.max(0, initialAyahNumber - 1))
            : 0;
        setActiveAyahIdx(startIdx);
        activeAyahIdxRef.current = startIdx;
        onUpdateAdvanceBookmark(data.meta.number, data.ayahs[startIdx].numberInSurah);
      })
      .catch(() => {
        if (!active) return;
        // During continuous playback, skip a Surah that is not cached / unavailable
        // instead of stopping the whole recitation.
        if (
          pendingAutoPlayRef.current &&
          continueAllSurahsRef.current &&
          selectedSurahNumRef.current < 114
        ) {
          setSelectedSurahNum((prev) => Math.min(114, prev + 1));
          return;
        }
        pendingAutoPlayRef.current = false;
        setBundle(null);
        setError(
          offlineOnlyAudio
            ? 'This Surah is not cached offline yet. Turn off Strict Offline while online to cache it.'
            : 'Could not load this Surah right now. Connect to the internet and try again.'
        );
      })
      .finally(() => {
        if (active) setLoadingBundle(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSurahNum, textEdition, offlineOnlyAudio]);

  // Keep offline-only flag fresh for error messages without reloading Surah on toggle
  const offlineOnlyRef = useRef(offlineOnlyAudio);
  offlineOnlyRef.current = offlineOnlyAudio;

  const activeAyah: QuranAyahItem | null = bundle?.ayahs[activeAyahIdx] ?? null;

  const getTrackUrl = useCallback(
    (ayah: QuranAyahItem, voiceId: string, useAlt = false): string => {
      if (useAlt) {
        if (voiceId === 'ar.alafasy' && ayah.audioArAlt) return ayah.audioArAlt;
        if (voiceId === 'ur.khan' && ayah.audioUrAlt) return ayah.audioUrAlt;
        if (voiceId === 'en.walk' && ayah.audioEnAlt) return ayah.audioEnAlt;
      }
      if (ayah.audioTracks[voiceId]) return ayah.audioTracks[voiceId];
      const voice = getVoice(voiceId);
      if (!voice) return '';
      return buildVerseAudioUrl(voice, selectedSurahNum, ayah.numberInSurah, ayah.number);
    },
    [selectedSurahNum]
  );

  const getNextStep = useCallback(
    (
      curBundle: SurahBundle | null,
      curIdx: number,
      curTrack: string,
      tracks: string[],
      allowAdvance: boolean
    ): { idx: number; track: string } | null => {
      if (!curBundle) return null;
      const verseTracks = tracks.filter((id) => getVoice(id)?.kind !== 'surah');
      const spokenTrack = tracks.find((id) => getVoice(id)?.kind === 'surah');
      const pos = verseTracks.indexOf(curTrack);
      if (pos !== -1 && pos < verseTracks.length - 1) {
        return { idx: curIdx, track: verseTracks[pos + 1] };
      }
      if (!allowAdvance) return null;
      if (curIdx < curBundle.ayahs.length - 1) {
        return { idx: curIdx + 1, track: verseTracks[0] ?? tracks[0] };
      }
      if (spokenTrack && curBundle.spokenSurahAudio[spokenTrack]) {
        return { idx: curIdx, track: spokenTrack };
      }
      return null;
    },
    []
  );

  const preloadNextTrack = useCallback(
    (idx: number, track: string) => {
      const next = getNextStep(
        bundleRef.current,
        idx,
        track,
        activeTracksRef.current,
        autoAdvanceRef.current && !singleAyahRef.current
      );
      const curBundle = bundleRef.current;
      if (!next || !curBundle) return;
      const url =
        getVoice(next.track)?.kind === 'surah'
          ? curBundle.spokenSurahAudio[next.track]
          : (() => {
              const nextAyah = curBundle.ayahs[next.idx];
              return nextAyah ? getTrackUrl(nextAyah, next.track, false) : '';
            })();
      if (!url) return;
      if (!preloadRef.current) {
        preloadRef.current = new Audio();
        preloadRef.current.preload = 'auto';
      }
      if (preloadRef.current.src !== url) preloadRef.current.src = url;
    },
    [getNextStep, getTrackUrl]
  );

  const playAudioUrl = useCallback(
    (idx: number, track: string, url: string, useAlt = false) => {
      const el = audioRef.current;
      if (!el || !url) return;
      usedFallbackRef.current = useAlt;
      shouldPlayRef.current = true;
      isTransitioningRef.current = true;
      activeAyahIdxRef.current = idx;
      activeTrackRef.current = track;
      setActiveAyahIdx(idx);
      setActiveTrack(track);
      setAudioError(null);
      setIsPlaying(true);

      const ayah = bundleRef.current?.ayahs[idx];
      if (ayah) onUpdateAdvanceBookmark(bundleRef.current!.meta.number, ayah.numberInSurah);

      if (el.src !== url) el.src = url;
      else el.currentTime = 0;

      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            isTransitioningRef.current = false;
            setIsPlaying(true);
            preloadNextTrack(idx, track);
          })
          .catch((err: unknown) => {
            isTransitioningRef.current = false;
            if ((err as { name?: string })?.name === 'AbortError') return;
            shouldPlayRef.current = false;
            setIsPlaying(false);
            setAudioError('Playback was paused by the browser. Tap Play to continue.');
          });
      } else {
        isTransitioningRef.current = false;
        preloadNextTrack(idx, track);
      }
    },
    [onUpdateAdvanceBookmark, preloadNextTrack]
  );

  const startTrack = useCallback(
    (idx: number, track: string, useAlt = false) => {
      const curBundle = bundleRef.current;
      if (!curBundle) return;
      const voice = getVoice(track);
      if (voice?.kind === 'surah') {
        const url = curBundle.spokenSurahAudio[track];
        if (url) {
          playAudioUrl(idx, track, url, false);
          return;
        }
        if (autoAdvanceRef.current && continueAllSurahsRef.current && selectedSurahNumRef.current < 114) {
          pendingAutoPlayRef.current = true;
          setSelectedSurahNum((prev) => Math.min(114, prev + 1));
          return;
        }
        setAudioError('Spoken translation audio is not available for this Surah.');
        shouldPlayRef.current = false;
        setIsPlaying(false);
        return;
      }
      const targetAyah = curBundle.ayahs[idx];
      if (!targetAyah) return;
      const nextUrl = getTrackUrl(targetAyah, track, useAlt);
      if (!nextUrl) return;
      playAudioUrl(idx, track, nextUrl, useAlt);
    },
    [getTrackUrl, playAudioUrl]
  );

  // Start the next Surah once its own bundle has loaded (Continuous Quran)
  useEffect(() => {
    if (!bundle || bundle.meta.number !== selectedSurahNum || !pendingAutoPlayRef.current) return;
    pendingAutoPlayRef.current = false;
    startTrack(0, activeTracksRef.current[0], false);
  }, [bundle, selectedSurahNum, startTrack]);

  useEffect(() => {
    return () => {
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      audioRef.current?.pause();
      audioRef.current?.removeAttribute('src');
      if (preloadRef.current) {
        preloadRef.current.pause();
        preloadRef.current.removeAttribute('src');
        preloadRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    ayahRefs.current[activeAyahIdx]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeAyahIdx, isPlaying]);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el || !activeAyah) return;
    setAudioError(null);
    if (isPlaying) {
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      el.pause();
      setIsPlaying(false);
    } else {
      const available = activeTracks;
      const targetTrack = available.includes(activeTrackRef.current)
        ? activeTrackRef.current
        : available[0];
      const expectedUrl =
        getVoice(targetTrack)?.kind === 'surah'
          ? bundle?.spokenSurahAudio[targetTrack]
          : getTrackUrl(activeAyah, targetTrack, usedFallbackRef.current);
      if (expectedUrl && el.src === expectedUrl && !el.ended && el.currentTime > 0) {
        shouldPlayRef.current = true;
        setIsPlaying(true);
        void el.play().catch((err: unknown) => {
          if ((err as { name?: string })?.name === 'AbortError') return;
          shouldPlayRef.current = false;
          setIsPlaying(false);
          setAudioError('Audio playback could not start. Tap Play again to retry.');
        });
      } else {
        repeatDoneRef.current = 0;
        setRepeatDone(0);
        startTrack(activeAyahIdxRef.current, targetTrack, false);
      }
    }
  };

  const playAyahAt = (idx: number, single = false) => {
    const curBundle = bundleRef.current;
    if (!curBundle) return;
    const clamped = Math.max(0, Math.min(curBundle.ayahs.length - 1, idx));
    singleAyahRef.current = single;
    setAyahMenuIdx(null);
    repeatDoneRef.current = 0;
    setRepeatDone(0);
    startTrack(clamped, activeTracksRef.current[0], false);
  };

  const advanceToNextSurah = useCallback(() => {
    if (selectedSurahNumRef.current >= 114) return false;
    pendingAutoPlayRef.current = true;
    singleAyahRef.current = false;
    setSelectedSurahNum((prev) => Math.min(114, prev + 1));
    return true;
  }, []);

  const handleEnded = useCallback(() => {
    const curBundle = bundleRef.current;
    if (!curBundle) return;

    // Hifz repeat: replay the current track up to repeatTarget times
    if (repeatDoneRef.current + 1 < repeatTargetRef.current) {
      repeatDoneRef.current += 1;
      setRepeatDone(repeatDoneRef.current);
      startTrack(activeAyahIdxRef.current, activeTrackRef.current, false);
      return;
    }
    repeatDoneRef.current = 0;
    setRepeatDone(0);

    const keepGoing = (autoAdvanceRef.current || continueAllSurahsRef.current) && !singleAyahRef.current;
    const next = getNextStep(
      curBundle,
      activeAyahIdxRef.current,
      activeTrackRef.current,
      activeTracksRef.current,
      keepGoing
    );
    if (next) {
      startTrack(next.idx, next.track, false);
      return;
    }
    if (singleAyahRef.current || !keepGoing) {
      singleAyahRef.current = false;
      shouldPlayRef.current = false;
      isTransitioningRef.current = false;
      setIsPlaying(false);
      return;
    }
    if (continueAllSurahsRef.current && advanceToNextSurah()) return;
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    setIsPlaying(false);
  }, [advanceToNextSurah, getNextStep, startTrack]);

  const handleAudioError = useCallback(() => {
    const curBundle = bundleRef.current;
    const curAyah = curBundle?.ayahs[activeAyahIdxRef.current];
    const curTrack = activeTrackRef.current;
    if (!curBundle || !curAyah) return;

    if (!usedFallbackRef.current && getVoice(curTrack)?.kind !== 'surah') {
      const altUrl =
        curTrack === 'ar.alafasy'
          ? curAyah.audioArAlt
          : curTrack === 'ur.khan'
            ? curAyah.audioUrAlt
            : curTrack === 'en.walk'
              ? curAyah.audioEnAlt
              : undefined;
      if (altUrl && altUrl !== audioRef.current?.src) {
        startTrack(activeAyahIdxRef.current, curTrack, true);
        return;
      }
    }

    const keepGoing = (autoAdvanceRef.current || continueAllSurahsRef.current) && !singleAyahRef.current;
    const next = shouldPlayRef.current
      ? getNextStep(
          curBundle,
          activeAyahIdxRef.current,
          curTrack,
          activeTracksRef.current,
          keepGoing
        )
      : null;

    if (next) {
      setAudioError(`Skipped unavailable ${voiceLabel(curTrack)} clip for Ayah ${curAyah.numberInSurah}.`);
      startTrack(next.idx, next.track, false);
      return;
    }
    if (shouldPlayRef.current && keepGoing && continueAllSurahsRef.current && advanceToNextSurah()) {
      setAudioError(`Skipped unavailable audio for Ayah ${curAyah.numberInSurah}; moving to next Surah.`);
      return;
    }
    setAudioError(`Could not load ${voiceLabel(curTrack)} audio for Ayah ${curAyah.numberInSurah}.`);
    shouldPlayRef.current = false;
    isTransitioningRef.current = false;
    setIsPlaying(false);
  }, [advanceToNextSurah, getNextStep, startTrack]);

  const restartFromFirstTrack = (nextTracks: string[]) => {
    repeatDoneRef.current = 0;
    setRepeatDone(0);
    if (isPlaying || shouldPlayRef.current) {
      startTrack(activeAyahIdxRef.current, nextTracks[0], false);
    } else {
      activeTrackRef.current = nextTracks[0];
      setActiveTrack(nextTracks[0]);
    }
  };

  const handleModeChange = (nextWithTranslation: boolean) => {
    let voiceId = translationVoiceId;
    if (nextWithTranslation && !voiceId) {
      voiceId = getPreferredVoiceForLanguage(textLanguage)?.id ?? '';
    }
    if (nextWithTranslation && !voiceId) {
      setWithTranslation(false);
      setShowTranslationText(true);
      setAudioError(
        'No verified spoken translation voice for this language; Arabic audio with translation text only.'
      );
      return;
    }
    setTranslationVoiceId(voiceId);
    setWithTranslation(nextWithTranslation);
    setAudioError(null);
    restartFromFirstTrack(buildPlaybackTracks(arabicVoiceId, voiceId, nextWithTranslation));
  };

  const handleArabicVoiceChange = (nextArabicId: string) => {
    setArabicVoiceId(nextArabicId);
    restartFromFirstTrack(buildPlaybackTracks(nextArabicId, translationVoiceId, withTranslation));
  };

  const handleTranslationVoiceChange = (nextVoiceId: string) => {
    setTranslationVoiceId(nextVoiceId);
    if (nextVoiceId) {
      const voice = getVoice(nextVoiceId);
      const langId = voice?.language ?? textLanguage;
      const lang = getTextLanguage(langId);
      const currentLang = TRANSLATION_LANGUAGES.find((l) =>
        l.editions.some((e) => e.id === textEdition)
      );
      setTextLanguage(lang.id);
      setTextEdition(currentLang?.id === lang.id ? textEdition : lang.defaultEdition);
      setShowTranslationText(true);
      setWithTranslation(true);
      restartFromFirstTrack(buildPlaybackTracks(arabicVoiceId, nextVoiceId, true));
    } else {
      setWithTranslation(false);
      restartFromFirstTrack(buildPlaybackTracks(arabicVoiceId, '', false));
    }
  };

  const handleLanguageChange = (nextLangId: string) => {
    const lang = getTextLanguage(nextLangId);
    const spoken = getPreferredVoiceForLanguage(lang.id);
    setTextLanguage(lang.id);
    setTextEdition(lang.defaultEdition);
    setShowTranslationText(true);
    setTranslationVoiceId(spoken?.id ?? '');
    setWithTranslation(Boolean(spoken));
    restartFromFirstTrack(buildPlaybackTracks(arabicVoiceId, spoken?.id ?? '', Boolean(spoken)));
  };

  // Selecting a Surah collapses the sidebar so the full player and all
  // voice / translation / Qari / continuous controls take the whole screen.
  const selectSurah = (number: number) => {
    if (number < 1 || number > 114) return;
    pendingAutoPlayRef.current = shouldPlayRef.current;
    singleAyahRef.current = false;
    setSelectedSurahNum(number);
    setShowSurahSidebar(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const stepSurah = (delta: number) => {
    selectSurah(selectedSurahNumRef.current + delta);
  };

  const handleStartFullQuran = () => {
    setAutoAdvance(true);
    setContinueAllSurahs(true);
    autoAdvanceRef.current = true;
    continueAllSurahsRef.current = true;
    singleAyahRef.current = false;
    shouldPlayRef.current = true;
    if (!bundleRef.current) {
      pendingAutoPlayRef.current = true;
      return;
    }
    startTrack(0, activeTracksRef.current[0], false);
  };

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.number).includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.englishNameTranslation.toLowerCase().includes(q) ||
        s.name.includes(q)
    );
  }, [surahs, surahSearch]);

  const handleCacheSurahAudio = async () => {
    if (!bundle || cachingState.active) return;
    const urls: string[] = [];
    for (const ayah of bundle.ayahs) {
      for (const track of activeTracks) {
        if (getVoice(track)?.kind === 'surah') continue;
        const url = getTrackUrl(ayah, track, false);
        if (url && isCacheableAudioUrl(url)) urls.push(url);
      }
    }
    if (urls.length === 0) {
      setCachingState({
        active: false,
        done: 0,
        total: 0,
        msg: 'This voice streams from a CDN that does not allow offline file caching; Surah text is cached offline.',
      });
      return;
    }
    setCachingState({
      active: true,
      done: 0,
      total: urls.length,
      msg: `Saving ${bundle.meta.englishName} audio offline...`,
    });
    const res = await preloadQariUrlsOffline(urls, (done, total) => {
      setCachingState({ active: true, done, total, msg: `Saving ${done}/${total} clips...` });
    });
    setCachingState({
      active: false,
      done: res.cached,
      total: res.total,
      msg: res.abortedEarly
        ? `Stopped early on slow/offline Wi-Fi (${res.cached}/${res.total} saved).`
        : `Saved ${res.cached}/${res.total} audio clips offline for ${bundle.meta.englishName}.`,
    });
  };

  return (
    <div className="space-y-5">
      <div className={`grid grid-cols-1 gap-5 ${showSurahSidebar ? 'lg:grid-cols-12' : ''}`}>
        {/* Left Sidebar: 114 Surahs (hidden after picking a Surah) */}
        {showSurahSidebar && (
        <aside className="lg:col-span-4 rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-4 flex flex-col gap-3 max-h-[560px] lg:max-h-[760px]">
          <div className="relative">
            <Search
              className="h-4 w-4 absolute top-1/2 -translate-y-1/2 left-3 text-[#9E7428] dark:text-[#D2AB5D] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={surahSearch}
              onChange={(e) => setSurahSearch(e.target.value)}
              placeholder="Search 114 Surahs…"
              aria-label="Search 114 Surahs"
              className="w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] pl-9 pr-3 py-2 text-xs text-[#1C1A17] dark:text-[#F3EDE0]"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {loadingSurahs && surahs.length === 0 ? (
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] py-4 text-center">
                Loading Surahs…
              </p>
            ) : (
              filteredSurahs.map((s) => {
                const active = s.number === selectedSurahNum;
                return (
                  <button
                    key={s.number}
                    type="button"
                    onClick={() => selectSurah(s.number)}
                    className={`w-full rounded-lg border px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                        : 'border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/60 dark:bg-[#141210]/60 text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-semibold tabular-nums shrink-0 w-6">
                        {s.number}.
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{s.englishName}</p>
                        <p className={`text-[10px] truncate ${active ? 'opacity-80' : 'text-[#5C5449] dark:text-[#B8AF9E]'}`}>
                          {s.englishNameTranslation} · {s.numberOfAyahs} ayahs
                        </p>
                      </div>
                    </div>
                    <span dir="rtl" className="font-arabic text-sm shrink-0">
                      {s.name.replace('سُورَةُ ', '')}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>
        )}

        {/* Full-width Player: Settings + Qari / Voice / Translation + Ayahs */}
        <section className={`${showSurahSidebar ? 'lg:col-span-8' : 'lg:col-span-12'} rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] overflow-hidden`}>
          <div className="p-4 sm:p-5 border-b border-[#ECE4D3] dark:border-[#2A2620] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0] inline-flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                  <span>{bundle ? `${bundle.meta.number}. ${bundle.meta.englishName}` : 'Full Quran Audio'}</span>
                </h2>
                {bundle && (
                  <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E] mt-0.5">
                    {bundle.meta.englishNameTranslation} · {bundle.meta.revelationType} ·{' '}
                    {bundle.meta.numberOfAyahs} ayahs
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowSurahSidebar((v) => !v)}
                  aria-label={showSurahSidebar ? 'Hide Surah list' : 'Show Surah list'}
                  className={`${chipClass} inline-flex items-center gap-1.5 text-[#1C1A17] dark:text-[#F3EDE0] ${
                    showSurahSidebar ? 'border-[#9E7428] dark:border-[#D2AB5D]' : ''
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showSurahSidebar ? 'Hide Surahs' : 'Surah List'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepSurah(-1)}
                  disabled={selectedSurahNum <= 1}
                  aria-label="Previous Surah"
                  title="Previous Surah"
                  className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] p-1.5 text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => stepSurah(1)}
                  disabled={selectedSurahNum >= 114}
                  aria-label="Next Surah"
                  title="Next Surah"
                  className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] p-1.5 text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleStartFullQuran}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7428] text-[#F5EFE2] px-3 py-1.5 text-[11px] font-semibold hover:bg-[#875F1D] cursor-pointer whitespace-nowrap"
                >
                  <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Listen Full Quran 1–114</span>
                </button>
              </div>
              {bundle && (
                <span dir="rtl" className="font-quran text-xl text-[#1C1A17] dark:text-[#F3EDE0]" style={{ fontFamily: arabicFontCss }}>
                  {bundle.meta.name}
                </span>
              )}
            </div>

            {/* With / Without Translation Mode */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: true, label: 'With Translation' },
                { id: false, label: 'Without Translation (Arabic Only)' },
              ].map((mode) => (
                <button
                  key={String(mode.id)}
                  type="button"
                  onClick={() => handleModeChange(mode.id)}
                  className={`${chipClass} ${
                    withTranslation === mode.id
                      ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Quick translation languages */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => handleLanguageChange(lang.id)}
                  className={`${chipClass} ${
                    textLanguage === lang.id
                      ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3] dark:bg-[#26231E] text-[#1C1A17] dark:text-[#F3EDE0]'
                      : 'text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3]/60 dark:hover:bg-[#26231E]/60'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            {/* All Settings Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Arabic Reciter ({getArabicVoices().length} verified Qaris)
                <select
                  value={arabicVoiceId}
                  onChange={(e) => handleArabicVoiceChange(e.target.value)}
                  className={selectClass}
                >
                  {getArabicVoices().map((v) => (
                    <option key={v.id} value={v.id}>{v.label}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Arabic Font ({QURAN_ARABIC_FONTS.length} free fonts)
                <select
                  value={arabicFontId}
                  onChange={(e) => setArabicFontId(e.target.value as typeof arabicFontId)}
                  className={selectClass}
                >
                  {QURAN_ARABIC_FONTS.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Spoken Translation (verified human voice)
                <select
                  value={withTranslation ? translationVoiceId : ''}
                  onChange={(e) => handleTranslationVoiceChange(e.target.value)}
                  className={selectClass}
                >
                  <option value="">None — Arabic + text only</option>
                  {getTranslationVoices()
                    .filter((v) => v.language === textLanguage)
                    .map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-1.5">
                <label className="block text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                  Translation Language
                  <select
                    value={textLanguage}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    className={selectClass}
                  >
                    {TRANSLATION_LANGUAGES.map((lang) => (
                      <option key={lang.id} value={lang.id}>
                        {lang.label}{lang.native ? ` · ${lang.native}` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                  Edition
                  <select
                    value={textEdition}
                    onChange={(e) => setTextEdition(e.target.value)}
                    className={selectClass}
                  >
                    {textLang.editions.map((ed) => (
                      <option key={ed.id} value={ed.id}>{ed.label}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Urdu Quran Translation (8 editions)
                <select
                  value={urduTranslation}
                  onChange={(e) => onUpdateUrduTranslation(e.target.value as UrduTranslationId)}
                  className={selectClass}
                >
                  {URDU_TRANSLATIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>{tr.label}</option>
                  ))}
                </select>
              </label>

              <div className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Hifz Repeat per Ayah
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {([1, 3, 5] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setRepeatTarget(cnt)}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border py-2 text-xs font-medium cursor-pointer tabular-nums ${
                        repeatTarget === cnt
                          ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0]'
                      }`}
                    >
                      <Repeat className="h-3 w-3" aria-hidden="true" />
                      <span>{cnt}×</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!spokenVoiceForLang && (
              <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]" role="status">
                No verified human spoken-translation voice for {textLang.label}. Arabic recitation plays only, and {showTranslationText ? `${textLang.label} translation text is shown` : 'translation text is hidden'}.
              </p>
            )}

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playAyahAt(activeAyahIdx - 1)}
                  disabled={!bundle || activeAyahIdx <= 0}
                  aria-label="Previous ayah"
                  className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] p-2.5 text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={!bundle}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-5 py-2.5 text-sm font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] cursor-pointer disabled:opacity-40"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isPlaying ? `Pause${repeatTarget > 1 && repeatDone > 0 ? ` (${repeatDone + 1}/${repeatTarget})` : ''}` : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => playAyahAt(activeAyahIdx + 1)}
                  disabled={!bundle || activeAyahIdx >= bundle.ayahs.length - 1}
                  aria-label="Next ayah"
                  className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] p-2.5 text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                <Volume2 className="h-4 w-4 text-[#9E7428] dark:text-[#D2AB5D] shrink-0" aria-hidden="true" />
                <span>
                  {activeAyah
                    ? `Ayah ${activeAyah.numberInSurah}/${bundle?.ayahs.length ?? 0} · ${voiceLabel(activeTrack)}`
                    : 'Ready'}
                </span>
              </div>

              <button
                type="button"
                disabled={!bundle || cachingState.active || offlineOnlyAudio}
                onClick={() => void handleCacheSurahAudio()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3 py-2 text-[11px] font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{cachingState.active ? `Saving ${cachingState.done}/${cachingState.total}` : 'Save Audio Offline'}</span>
              </button>
            </div>

            {/* Text + Playback Toggles */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#1C1A17] dark:text-[#F3EDE0]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showTranslationText}
                  onChange={(e) => setShowTranslationText(e.target.checked)}
                  className="accent-[#9E7428]"
                />
                <span>Show {textLang.label} Text ({selectedEdition.label})</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  className="accent-[#9E7428]"
                />
                <span>Auto-next Ayah</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={continueAllSurahs}
                  onChange={(e) => {
                    setContinueAllSurahs(e.target.checked);
                    if (e.target.checked) setAutoAdvance(true);
                  }}
                  className="accent-[#9E7428]"
                />
                <span className="inline-flex items-center gap-1">
                  <Repeat className="h-3 w-3" /> Continuous Quran (1–114)
                </span>
              </label>
            </div>

            {(error || audioError || cachingState.msg) && (
              <div className="space-y-1">
                {error && (
                  <p className="text-xs text-[#9E7428] dark:text-[#D2AB5D] flex items-center gap-1.5" role="status">
                    <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </p>
                )}
                {audioError && (
                  <p className="text-xs text-[#9E7428] dark:text-[#D2AB5D]" role="status">{audioError}</p>
                )}
                {cachingState.msg && (
                  <p className="text-xs text-[#1F6B54] dark:text-[#57B593]" role="status">{cachingState.msg}</p>
                )}
              </div>
            )}

            <audio
              ref={audioRef}
              preload="auto"
              playsInline
              onPlay={() => setIsPlaying(true)}
              onPause={(e) => {
                if (!e.currentTarget.ended && !isTransitioningRef.current) {
                  shouldPlayRef.current = false;
                  setIsPlaying(false);
                }
              }}
              onEnded={handleEnded}
              onError={handleAudioError}
              className="hidden"
            />
          </div>

          {/* Ayahs Reader List */}
          <div className="p-4 sm:p-5 space-y-2.5 max-h-[540px] overflow-y-auto">
            {loadingBundle ? (
              <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] py-8 text-center">
                Loading Surah with Arabic, {textLang.label} translation &amp; audio…
              </p>
            ) : !bundle ? (
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] py-6 text-center">
                Select a Surah or connect to the internet to load its recitation.
              </p>
            ) : (
              bundle.ayahs.map((ayah, idx) => {
                const isCurrent = idx === activeAyahIdx;
                return (
                  <div
                    key={ayah.number}
                    ref={(el) => {
                      ayahRefs.current[idx] = el;
                    }}
                    onClick={() => playAyahAt(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        playAyahAt(idx);
                      }
                    }}
                    className={`rounded-xl border p-4 space-y-2 cursor-pointer transition-colors ${
                      isCurrent
                        ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/75 dark:bg-[#26231E]'
                        : 'border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/60 dark:bg-[#141210]/60 hover:border-[#9E7428]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                      <span className="font-semibold text-[#9E7428] dark:text-[#D2AB5D]">
                        {bundle.meta.number}:{ayah.numberInSurah}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {isCurrent && isPlaying ? (
                          <>
                            <Pause className="h-3.5 w-3.5" /> Playing
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" /> Play
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        aria-label={`Options for Ayah ${ayah.numberInSurah}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setAyahMenuIdx((prev) => (prev === idx ? null : idx));
                        }}
                        className="rounded-md border border-[#DFD5C2] dark:border-[#322E27] inline-flex h-7 w-7 items-center justify-center cursor-pointer"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {ayahMenuIdx === idx && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                        className="flex flex-wrap gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-2"
                      >
                        <button
                          type="button"
                          onClick={() => playAyahAt(idx, true)}
                          className={chipClass + ' text-[#1C1A17] dark:text-[#F3EDE0]'}
                        >
                          Play this Ayah only
                        </button>
                        <button
                          type="button"
                          onClick={() => playAyahAt(idx, false)}
                          className={chipClass + ' border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'}
                        >
                          Play from here (continuous)
                        </button>
                        <button
                          type="button"
                          onClick={() => playAyahAt(idx + 1, true)}
                          disabled={idx >= bundle.ayahs.length - 1}
                          className={chipClass + ' text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40'}
                        >
                          Play next Ayah
                        </button>
                      </div>
                    )}

                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-right text-xl sm:text-2xl leading-[2.1] text-[#1C1A17] dark:text-[#F3EDE0]"
                      style={{ fontFamily: arabicFontCss }}
                    >
                      {ayah.arabic}
                    </p>

                    {showTranslationText && ayah.translationText && (
                      <p
                        dir={textLang.rtl ? 'rtl' : 'ltr'}
                        lang={textLang.id}
                        className={`text-sm leading-relaxed text-[#5C5449] dark:text-[#B8AF9E] border-t border-[#ECE4D3] dark:border-[#2A2620] pt-2 ${
                          textLang.rtl ? 'text-right font-urdu' : ''
                        }`}
                      >
                        {ayah.translationText}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
