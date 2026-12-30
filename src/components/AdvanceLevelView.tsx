import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  Lock,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Unlock,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { HIFZ_SURAH_NUMBERS, TAJWEED_MASTERY_RULES, WAQF_SIGNS } from '../data/advanceData';
import { QARI_RECITERS, type QariReciterId } from '../data/qariAudio';
import { SURAH_CATALOG } from '../data/surahCatalog';
import type { CachedSurahData, ChildProfile, DisplaySettings, ParentalSettings } from '../types';
import { getWorldLanguageOption } from '../data/islamicSettings';
import { getAdvanceUnlockStatus } from '../utils/advanceUnlock';
import { getResumeTarget } from '../utils/storage';
import { getCachedSurahNumbers, loadSurahOfflineFirst } from '../utils/surahCache';
import {
  preloadQariUrlsOffline,
  speakDirectAyah,
  stopSpeaking,
} from '../utils/voiceEngine';

interface AdvanceLevelViewProps {
  profile: ChildProfile;
  parental: ParentalSettings;
  display: DisplaySettings;
  isOnline: boolean;
  onUpdateParental: (next: ParentalSettings) => void;
  onUpdateAdvanceBookmark: (surahNumber: number, ayahNumber: number) => void;
  onToggleHifzStatus: (surahNumber: number, status: 'none' | 'learning' | 'memorized') => void;
  onOpenLesson: (lessonId: number, tileId?: string) => void;
  onOpenParents: () => void;
}

type AdvanceTab = 'audio' | 'hifz' | 'tajweed';

export const AdvanceLevelView: React.FC<AdvanceLevelViewProps> = ({
  profile,
  parental,
  display,
  isOnline,
  onUpdateParental,
  onUpdateAdvanceBookmark,
  onToggleHifzStatus,
  onOpenLesson,
  onOpenParents,
}) => {
  const status = useMemo(
    () => getAdvanceUnlockStatus(profile, parental),
    [profile, parental]
  );
  const qaidaResume = useMemo(
    () => getResumeTarget(profile, parental.lockedLessonIds),
    [profile, parental.lockedLessonIds]
  );

  const [tab, setTab] = useState<AdvanceTab>('audio');
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(
    profile.lastAdvanceSurah ?? 1
  );
  const [surahData, setSurahData] = useState<CachedSurahData | null>(null);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cachedNumbers, setCachedNumbers] = useState<number[]>([]);

  // Continuous Qari Audio Player state
  const [currentAyahIdx, setCurrentAyahIdx] = useState<number>(
    Math.max(0, (profile.lastAdvanceAyah ?? 1) - 1)
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [repeatTarget, setRepeatTarget] = useState<1 | 3 | 5>(1);
  const [repeatDone, setRepeatDone] = useState(0);
  const [playerNote, setPlayerNote] = useState('');
  const [cachingState, setCachingState] = useState<{
    active: boolean;
    done: number;
    total: number;
    msg: string;
  }>({ active: false, done: 0, total: 0, msg: '' });

  const playSessionRef = useRef(0);
  const isPlayingRef = useRef(false);

  const stopAudioSession = () => {
    playSessionRef.current += 1;
    isPlayingRef.current = false;
    setIsPlaying(false);
    setRepeatDone(0);
    stopSpeaking();
  };

  useEffect(() => {
    void getCachedSurahNumbers().then(setCachedNumbers);
    return () => {
      stopAudioSession();
    };
  }, []);

  useEffect(() => {
    setSelectedSurahNum(profile.lastAdvanceSurah ?? 1);
    setCurrentAyahIdx(Math.max(0, (profile.lastAdvanceAyah ?? 1) - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id]);

  // Load selected Surah offline-first whenever unlocked & surah changes
  useEffect(() => {
    if (!status.isUnlocked) return;
    let cancelled = false;
    stopAudioSession();
    setLoadingSurah(true);
    setLoadError(null);
    setCachingState({ active: false, done: 0, total: 0, msg: '' });

    const extraLang = getWorldLanguageOption(display.worldLanguage);
    void loadSurahOfflineFirst(selectedSurahNum, {
      offlineOnly: parental.offlineOnlyAudio,
      enEdition: display.englishTranslation,
      urEdition: display.urduTranslation,
      extraEdition: extraLang.editionId || undefined,
    }).then((res) => {
      if (cancelled) return;
      setLoadingSurah(false);
      if (res.ok && res.data) {
        setSurahData(res.data);
        const preferredIdx =
          selectedSurahNum === profile.lastAdvanceSurah && profile.lastAdvanceAyah
            ? Math.min(res.data.ayahs.length - 1, Math.max(0, profile.lastAdvanceAyah - 1))
            : 0;
        setCurrentAyahIdx(preferredIdx);
        void getCachedSurahNumbers().then(setCachedNumbers);
      } else {
        setSurahData(null);
        setLoadError(res.error ?? 'Could not load Surah audio text.');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    status.isUnlocked,
    selectedSurahNum,
    parental.offlineOnlyAudio,
    display.englishTranslation,
    display.urduTranslation,
    display.worldLanguage,
  ]);

  const startContinuousFrom = async (startIdx: number) => {
    if (!surahData || surahData.ayahs.length === 0) return;
    stopAudioSession();
    const session = playSessionRef.current;
    isPlayingRef.current = true;
    setIsPlaying(true);

    for (let idx = startIdx; idx < surahData.ayahs.length; idx++) {
      if (playSessionRef.current !== session || !isPlayingRef.current) break;
      const ayah = surahData.ayahs[idx];
      setCurrentAyahIdx(idx);
      onUpdateAdvanceBookmark(surahData.number, ayah.numberInSurah);

      for (let r = 1; r <= repeatTarget; r++) {
        if (playSessionRef.current !== session || !isPlayingRef.current) break;
        setRepeatDone(r);
        setPlayerNote(
          `Reciting ${surahData.englishName} ${surahData.number}:${ayah.numberInSurah}${
            repeatTarget > 1 ? ` (repeat ${r}/${repeatTarget})` : ''
          }`
        );

        const res = await speakDirectAyah(
          surahData.number,
          ayah.numberInSurah,
          ayah.textAr,
          parental.reciter,
          parental.speechRate,
          { offlineOnly: parental.offlineOnlyAudio }
        );
        if (playSessionRef.current !== session || !isPlayingRef.current) break;
        if (!res.ok) {
          setPlayerNote(res.message ?? 'Audio unavailable offline for this ayah.');
          isPlayingRef.current = false;
          setIsPlaying(false);
          return;
        }
        if (r < repeatTarget) {
          await new Promise((done) => window.setTimeout(done, 450));
        }
      }
    }

    if (playSessionRef.current === session) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      setRepeatDone(0);
      setPlayerNote(`Finished ${surahData.englishName}.`);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopAudioSession();
      setPlayerNote('Paused.');
    } else {
      void startContinuousFrom(currentAyahIdx);
    }
  };

  const handleStepAyah = (delta: number) => {
    if (!surahData) return;
    const nextIdx = Math.max(0, Math.min(surahData.ayahs.length - 1, currentAyahIdx + delta));
    setCurrentAyahIdx(nextIdx);
    onUpdateAdvanceBookmark(surahData.number, surahData.ayahs[nextIdx].numberInSurah);
    if (isPlaying) {
      void startContinuousFrom(nextIdx);
    }
  };

  const handleCacheSurahAudio = async () => {
    if (!surahData || cachingState.active) return;
    const urls = surahData.ayahs.map((a) => {
      const key = `${String(surahData.number).padStart(3, '0')}${String(a.numberInSurah).padStart(3, '0')}`;
      return `/api/qari?type=ayah&key=${key}&reciter=${parental.reciter}`;
    });
    setCachingState({
      active: true,
      done: 0,
      total: urls.length,
      msg: `Saving ${surahData.englishName} audio offline...`,
    });
    const res = await preloadQariUrlsOffline(urls, (done, total) => {
      setCachingState({ active: true, done, total, msg: `Saving ${done}/${total} ayahs...` });
    });
    setCachingState({
      active: false,
      done: res.cached,
      total: res.total,
      msg: res.abortedEarly
        ? `Stopped early on slow/offline Wi-Fi (${res.cached}/${res.total} saved).`
        : `Saved ${res.cached}/${res.total} ayahs offline for ${surahData.englishName}.`,
    });
  };

  const hifzStats = useMemo(() => {
    const map = profile.hifzProgress ?? {};
    let memorized = 0;
    let learning = 0;
    for (const num of HIFZ_SURAH_NUMBERS) {
      if (map[num] === 'memorized') memorized += 1;
      else if (map[num] === 'learning') learning += 1;
    }
    return { memorized, learning, total: HIFZ_SURAH_NUMBERS.length };
  }, [profile.hifzProgress]);

  // LOCKED GATE: shown until Noorani Qaida reaches 100% completion (or parent enables Early Unlock)
  if (!status.isUnlocked) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-8 sm:p-10 text-center space-y-6">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-[#ECE4D3] dark:bg-[#26231E] flex items-center justify-center text-[#9E7428] dark:text-[#D2AB5D]">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D] tracking-wide">
              Next Milestone After Noorani Qaida
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
              Advance Level: Full Quran Audio &amp; Tajweed
            </h1>
            <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] max-w-lg mx-auto leading-relaxed">
              Complete all 17 Noorani Qaida lessons with <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">{profile.name}</strong> to automatically unlock the dedicated Advance Quran Audio Player (5 real Qaris), Hifz Juz Amma tracker, and Tajweed Mastery guide.
            </p>
          </div>

          {/* Progress toward automatic unlock */}
          <div className="max-w-md mx-auto rounded-xl border border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/70 dark:bg-[#141210] p-5 space-y-3 text-left">
            <div className="flex items-center justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <span>Qaida Completion</span>
              <span className="font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
                {status.progressPct}% ({status.masteredCount}/{status.totalItems})
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#ECE4D3] dark:bg-[#26231E] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#9E7428] dark:bg-[#D2AB5D] transition-all"
                style={{ width: `${Math.max(status.masteredCount > 0 ? 3 : 0, status.progressPct)}%` }}
              />
            </div>
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
              {status.completedLessons} of {status.totalLessons} lessons completed · Unlocks automatically at 100%
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenLesson(qaidaResume.lesson.id, qaidaResume.tile.id)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-5 py-2.5 text-sm font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] cursor-pointer whitespace-nowrap"
            >
              <span>Continue Lesson {qaidaResume.lesson.number}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenParents}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-4 py-2.5 text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E] cursor-pointer whitespace-nowrap"
            >
              <Unlock className="h-4 w-4" aria-hidden="true" />
              <span>Parent Early Unlock</span>
            </button>
          </div>

          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            Already finished printed Noorani Qaida? Parents can unlock Advance Level anytime inside Parental Controls (PIN required).
          </p>
        </div>
      </div>
    );
  }

  const activeAyah = surahData?.ayahs[currentAyahIdx];

  return (
    <div className="space-y-8">
      {/* Unlocked Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">
            <Award className="h-4 w-4" aria-hidden="true" />
            <span>
              {status.isQaidaComplete
                ? `Unlocked by completing all 17 Qaida lessons — MashaAllah, ${profile.name}!`
                : 'Unlocked early by parent · Zero API keys · Offline ready'}
            </span>
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Advance Quran Sanctuary
          </h1>
          <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Continuous full-Quran Qari audio with Hifz repeat, Juz Amma tracker, and Tajweed mastery reference.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#ECE4D3] dark:bg-[#26231E] self-start md:self-auto">
          {(
            [
              { id: 'audio', label: 'Quran Audio' },
              { id: 'hifz', label: `Hifz (${hifzStats.memorized}/${hifzStats.total})` },
              { id: 'tajweed', label: 'Tajweed Guide' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0]'
                  : 'text-[#5C5449] dark:text-[#B8AF9E]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: FULL QURAN AUDIO PLAYER (5 verified zero-key studio reciters) */}
      {tab === 'audio' && (
        <div className="space-y-6">
          {/* Player Controls Card */}
          <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <label className="md:col-span-5 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Choose Surah (1–114)
                <select
                  value={selectedSurahNum}
                  onChange={(e) => setSelectedSurahNum(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2 text-sm text-[#1C1A17] dark:text-[#F3EDE0]"
                >
                  {SURAH_CATALOG.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.englishName} ({s.ayahs} ayahs)
                      {cachedNumbers.includes(s.number) ? ' · Offline' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="md:col-span-4 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Quran Reciter (5 real voices)
                <select
                  value={parental.reciter}
                  onChange={(e) =>
                    onUpdateParental({
                      ...parental,
                      reciter: e.target.value as QariReciterId,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2 text-sm text-[#1C1A17] dark:text-[#F3EDE0]"
                >
                  {QARI_RECITERS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} — {r.style}
                    </option>
                  ))}
                </select>
              </label>

              <div className="md:col-span-3 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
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

            {loadingSurah && (
              <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] py-6 text-center">
                Loading Surah (with 7.5s timeout on slow Wi-Fi)...
              </p>
            )}

            {!loadingSurah && loadError && (
              <div className="rounded-xl border border-[#9E7428]/50 bg-[#ECE4D3]/60 dark:bg-[#26231E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#1C1A17] dark:text-[#F3EDE0] flex items-center gap-2">
                  <WifiOff className="h-4 w-4 text-[#9E7428] shrink-0" aria-hidden="true" />
                  <span>{loadError}</span>
                </p>
                {cachedNumbers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSurahNum(cachedNumbers[0])}
                    className="rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Open Offline Surah {cachedNumbers[0]}
                  </button>
                )}
              </div>
            )}

            {surahData && !loadingSurah && activeAyah && (
              <div className="space-y-5 pt-2">
                {/* Active Ayah Focus Display */}
                <div className="rounded-xl border border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2] dark:bg-[#141210] p-6 text-center space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                    <span className="tabular-nums">
                      {surahData.englishName} · Ayah {activeAyah.numberInSurah} of {surahData.numberOfAyahs}
                    </span>
                    <span className="font-arabic text-base text-[#9E7428] dark:text-[#D2AB5D]" dir="rtl">
                      {surahData.nameAr}
                    </span>
                  </div>
                  <p
                    className="font-quran text-[#1C1A17] dark:text-[#F3EDE0] leading-loose"
                    dir="rtl"
                    style={{ fontSize: `${2.05 * Math.min(1.25, display.arabicScale)}rem` }}
                  >
                    {activeAyah.textAr}
                  </p>
                  {activeAyah.textUr && (
                    <p className="font-urdu text-sm sm:text-base text-[#5C5449] dark:text-[#B8AF9E]" dir="rtl">
                      {activeAyah.textUr}
                    </p>
                  )}
                  {activeAyah.textEn && (
                    <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] max-w-2xl mx-auto">
                      {activeAyah.textEn}
                    </p>
                  )}
                  {activeAyah.textExtra && (() => {
                    const wl = getWorldLanguageOption(display.worldLanguage);
                    return (
                      <p
                        dir={wl.rtl ? 'rtl' : 'ltr'}
                        className="text-sm font-medium text-[#1F6B54] dark:text-[#57B593] max-w-2xl mx-auto"
                      >
                        {activeAyah.textExtra}
                      </p>
                    );
                  })()}
                </div>

                {/* Transport Controls */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentAyahIdx <= 0}
                      onClick={() => handleStepAyah(-1)}
                      aria-label="Previous ayah"
                      className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] p-2.5 text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40 cursor-pointer"
                    >
                      <SkipBack className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-5 py-2.5 text-sm font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] cursor-pointer"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4" aria-hidden="true" />
                          <span>
                            Pause{repeatTarget > 1 && repeatDone > 0 ? ` (${repeatDone}/${repeatTarget})` : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" aria-hidden="true" />
                          <span>Play From Ayah {activeAyah.numberInSurah}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={currentAyahIdx >= surahData.ayahs.length - 1}
                      onClick={() => handleStepAyah(1)}
                      aria-label="Next ayah"
                      className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] p-2.5 text-[#1C1A17] dark:text-[#F3EDE0] disabled:opacity-40 cursor-pointer"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={cachingState.active || parental.offlineOnlyAudio || !isOnline}
                    onClick={() => void handleCacheSurahAudio()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {cachingState.active
                        ? `Saving ${cachingState.done}/${cachingState.total}`
                        : 'Save Surah Audio Offline'}
                    </span>
                  </button>
                </div>

                {(playerNote || cachingState.msg) && (
                  <p className="text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">
                    {cachingState.msg || playerNote}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Clickable Ayah Follow-Along List */}
          {surahData && !loadingSurah && (
            <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] divide-y divide-[#ECE4D3] dark:divide-[#2A2620] max-h-[420px] overflow-y-auto">
              {surahData.ayahs.map((ayah, idx) => {
                const active = idx === currentAyahIdx;
                return (
                  <button
                    key={ayah.numberInSurah}
                    type="button"
                    onClick={() => void startContinuousFrom(idx)}
                    className={`w-full text-left p-4 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#ECE4D3]/75 dark:bg-[#26231E]'
                        : 'hover:bg-[#F5EFE2]/60 dark:hover:bg-[#23201B]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D] tabular-nums shrink-0 pt-1">
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{ayah.numberInSurah}</span>
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="font-quran text-xl text-right text-[#1C1A17] dark:text-[#F3EDE0]" dir="rtl">
                        {ayah.textAr}
                      </p>
                      <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] line-clamp-1">
                        {ayah.textEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JUZ AMMA HIFZ TRACKER */}
      {tab === 'hifz' && (
        <div className="space-y-4">
          <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Track memorization locally for <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">{profile.name}</strong> after graduating from Noorani Qaida. Tap any Surah status to update, or jump straight into Qari recitation.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {HIFZ_SURAH_NUMBERS.map((num) => {
              const meta = SURAH_CATALOG.find((s) => s.number === num);
              if (!meta) return null;
              const current = profile.hifzProgress?.[num] ?? 'none';
              return (
                <div
                  key={num}
                  className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                        Surah {meta.number} · {meta.ayahs} ayahs
                      </p>
                      <h3 className="font-display text-base font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                        {meta.englishName}
                      </h3>
                    </div>
                    <span className="font-arabic text-xl text-[#1C1A17] dark:text-[#F3EDE0]" dir="rtl">
                      {meta.nameAr}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onToggleHifzStatus(num, 'none')}
                      className={`py-1.5 rounded-md border cursor-pointer ${
                        current === 'none'
                          ? 'border-[#9E7428] bg-[#ECE4D3] dark:bg-[#26231E] text-[#1C1A17] dark:text-[#F3EDE0] font-medium'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                      }`}
                    >
                      Queued
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHifzStatus(num, 'learning')}
                      className={`py-1.5 rounded-md border cursor-pointer ${
                        current === 'learning'
                          ? 'border-[#9E7428] bg-[#9E7428] text-white font-medium'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                      }`}
                    >
                      Learning
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHifzStatus(num, 'memorized')}
                      className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-md border cursor-pointer ${
                        current === 'memorized'
                          ? 'border-[#1F6B54] bg-[#1F6B54] text-white font-medium'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                      }`}
                    >
                      {current === 'memorized' && <CheckCircle2 className="h-3 w-3" />}
                      <span>Hifz</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSurahNum(num);
                      setTab('audio');
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 pt-2 border-t border-[#ECE4D3] dark:border-[#2A2620] text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D] hover:underline cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Listen &amp; Repeat</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: TAJWEED & WAQF MASTERY REFERENCE */}
      {tab === 'tajweed' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {TAJWEED_MASTERY_RULES.map((rule) => (
              <div
                key={rule.id}
                className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className={`font-display text-lg font-semibold ${rule.colorClass}`}>
                      {rule.titleEn}
                    </h3>
                    <p className="font-urdu text-sm text-[#5C5449] dark:text-[#B8AF9E]" dir="rtl">
                      {rule.titleUr}
                    </p>
                  </div>
                  <span className="font-arabic text-xl text-[#1C1A17] dark:text-[#F3EDE0]" dir="rtl">
                    {rule.titleAr}
                  </span>
                </div>
                <p className="text-sm text-[#1C1A17] dark:text-[#F3EDE0] leading-relaxed">
                  {rule.summaryEn}
                </p>
                <p className="font-urdu text-sm text-right text-[#5C5449] dark:text-[#B8AF9E]" dir="rtl">
                  {rule.summaryUr}
                </p>
                <div className="rounded-lg bg-[#F5EFE2] dark:bg-[#141210] border border-[#ECE4D3] dark:border-[#2A2620] px-4 py-3 text-center">
                  <p className="font-quran text-2xl text-[#1C1A17] dark:text-[#F3EDE0]" dir="rtl">
                    {rule.exampleAr}
                  </p>
                  <p className="mt-1 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                    {rule.exampleNote}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
              Waqf (Stop Signs) Quick Reference
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {WAQF_SIGNS.map((sign) => (
                <div
                  key={sign.nameEn}
                  className="rounded-xl border border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/60 dark:bg-[#141210] p-4 flex items-start gap-3"
                >
                  <span className="font-arabic text-2xl font-bold text-[#9E7428] dark:text-[#D2AB5D] min-w-[32px] text-center">
                    {sign.symbol}
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                      {sign.nameEn} <span className="font-urdu font-normal opacity-80">({sign.nameUr})</span>
                    </p>
                    <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{sign.meaning}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
