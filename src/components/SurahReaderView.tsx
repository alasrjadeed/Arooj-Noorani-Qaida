import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Download,
  Search,
  Square,
  Trash2,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { SURAH_CATALOG } from '../data/surahCatalog';
import type {
  ArabicFontId,
  CachedSurahData,
  DisplaySettings,
  ParentalSettings,
  SurahAyah,
  SurahWord,
} from '../types';
import {
  DEFAULT_EN_EDITION,
  DEFAULT_UR_EDITION,
  getEnglishTranslationLabel,
  getUrduTranslationLabel,
  getWorldLanguageOption,
} from '../data/islamicSettings';
import { ARABIC_FONT_OPTIONS } from '../utils/fonts';
import {
  getCachedSurahNumbers,
  loadSurahOfflineFirst,
  removeCachedSurah,
} from '../utils/surahCache';
import {
  preloadQariUrlsOffline,
  speakDirectAyah,
  speakDirectQariWord,
  stopSpeaking,
} from '../utils/voiceEngine';

interface SurahReaderViewProps {
  display: DisplaySettings;
  parental: ParentalSettings;
  isOnline: boolean;
  onUpdateDisplay: (next: DisplaySettings) => void;
}

type CatalogFilter = 'short' | 'saved' | 'all';

export const SurahReaderView: React.FC<SurahReaderViewProps> = ({
  display,
  parental,
  isOnline,
  onUpdateDisplay,
}) => {
  const [filter, setFilter] = useState<CatalogFilter>('short');
  const [query, setQuery] = useState('');
  const [cachedNumbers, setCachedNumbers] = useState<number[]>([]);

  const [activeSurahNumber, setActiveSurahNumber] = useState<number | null>(null);
  const [surahData, setSurahData] = useState<CachedSurahData | null>(null);
  const [dataSource, setDataSource] = useState<'cache' | 'live' | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [wordMode, setWordMode] = useState(true);
  const [showEn, setShowEn] = useState(true);
  const [showUr, setShowUr] = useState(true);
  const [showTranslit, setShowTranslit] = useState(true);

  const [activeWordId, setActiveWordId] = useState<string | null>(null);
  const [activeAyahNum, setActiveAyahNum] = useState<number | null>(null);
  const [audioNote, setAudioNote] = useState('');
  const [audioCaching, setAudioCaching] = useState<{
    active: boolean;
    done: number;
    total: number;
    msg: string;
  }>({ active: false, done: 0, total: 0, msg: '' });

  const refreshCachedList = async () => {
    const nums = await getCachedSurahNumbers();
    setCachedNumbers(nums);
  };

  useEffect(() => {
    void refreshCachedList();
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const requestSeqRef = useRef(0);
  const audioSeqRef = useRef(0);

  const openSurah = async (surahNumber: number) => {
    const seq = ++requestSeqRef.current;
    audioSeqRef.current += 1;
    stopSpeaking();
    setActiveSurahNumber(surahNumber);
    setActiveWordId(null);
    setActiveAyahNum(null);
    setAudioNote('');
    setAudioCaching({ active: false, done: 0, total: 0, msg: '' });
    setLoading(true);
    setLoadError(null);
    setSurahData(null);

    const extraLang = getWorldLanguageOption(display.worldLanguage);
    const res = await loadSurahOfflineFirst(surahNumber, {
      offlineOnly: parental.offlineOnlyAudio,
      enEdition: display.englishTranslation ?? DEFAULT_EN_EDITION,
      urEdition: display.urduTranslation ?? DEFAULT_UR_EDITION,
      extraEdition: extraLang.editionId || undefined,
    });
    if (requestSeqRef.current !== seq) return;
    setLoading(false);

    if (res.ok && res.data) {
      setSurahData(res.data);
      setDataSource(res.source ?? 'cache');
      await refreshCachedList();
    } else {
      setLoadError(res.error ?? 'Could not open this Surah.');
    }
  };

  useEffect(() => {
    if (activeSurahNumber !== null) {
      void openSurah(activeSurahNumber);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [display.englishTranslation, display.urduTranslation, display.worldLanguage]);

  const handlePlayWord = async (word: SurahWord) => {
    const seq = ++audioSeqRef.current;
    setActiveAyahNum(null);
    setActiveWordId(word.id);
    setAudioNote(`Playing ${word.transliteration ?? word.textUthmani}...`);
    const res = await speakDirectQariWord(
      word.audioKey,
      word.textUthmani,
      Math.max(0.7, Math.min(1.1, parental.speechRate)),
      {
        offlineOnly: parental.offlineOnlyAudio,
        onEnd: () => {
          if (audioSeqRef.current === seq) setActiveWordId(null);
        },
      }
    );
    if (audioSeqRef.current !== seq) return;
    setActiveWordId(null);
    setAudioNote(res.message ?? '');
  };

  const handlePlayAyah = async (ayah: SurahAyah) => {
    if (!surahData) return;
    if (activeAyahNum === ayah.numberInSurah) {
      audioSeqRef.current += 1;
      stopSpeaking();
      setActiveAyahNum(null);
      setAudioNote('');
      return;
    }
    const seq = ++audioSeqRef.current;
    setActiveWordId(null);
    setActiveAyahNum(ayah.numberInSurah);
    setAudioNote(`Loading Ayah ${surahData.number}:${ayah.numberInSurah}...`);
    const res = await speakDirectAyah(
      surahData.number,
      ayah.numberInSurah,
      ayah.textAr,
      parental.reciter,
      parental.speechRate,
      {
        offlineOnly: parental.offlineOnlyAudio,
        onEnd: () => {
          if (audioSeqRef.current === seq) setActiveAyahNum(null);
        },
      }
    );
    if (audioSeqRef.current !== seq) return;
    setActiveAyahNum(null);
    setAudioNote(res.message ?? '');
  };

  const handleCacheSurahAudio = async () => {
    if (!surahData || audioCaching.active) return;
    const urls: string[] = [];
    for (const ayah of surahData.ayahs) {
      const key = `${String(surahData.number).padStart(3, '0')}${String(ayah.numberInSurah).padStart(3, '0')}`;
      urls.push(`/api/qari?type=ayah&key=${key}&reciter=${parental.reciter}`);
    }
    // For short Surahs (<= 15 ayahs), also cache individual word-by-word Qari clips
    if (surahData.numberOfAyahs <= 15) {
      for (const ayah of surahData.ayahs) {
        for (const w of ayah.words) {
          if (w.audioKey) urls.push(`/api/qari?type=wbw&key=${w.audioKey}`);
        }
      }
    }
    setAudioCaching({
      active: true,
      done: 0,
      total: urls.length,
      msg: 'Saving Qari audio clips offline...',
    });
    const res = await preloadQariUrlsOffline(urls, (done, total) => {
      setAudioCaching({
        active: true,
        done,
        total,
        msg: `Saving ${done}/${total} clips...`,
      });
    });
    setAudioCaching({
      active: false,
      done: res.cached,
      total: res.total,
      msg: res.abortedEarly
        ? `Stopped early on slow/offline Wi-Fi (${res.cached}/${res.total} saved). Text remains offline.`
        : `Saved ${res.cached}/${res.total} Qari clips offline for ${surahData.englishName}.`,
    });
  };

  const handleRemoveOfflineCopy = async () => {
    if (!surahData) return;
    await removeCachedSurah(surahData.number);
    await refreshCachedList();
    setActiveSurahNumber(null);
    setSurahData(null);
  };

  const cachedSet = useMemo(() => new Set(cachedNumbers), [cachedNumbers]);

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SURAH_CATALOG.filter((s) => {
      if (filter === 'short' && !s.kidFriendly) return false;
      if (filter === 'saved' && !cachedSet.has(s.number)) return false;
      if (!q) return true;
      return (
        s.englishName.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q) ||
        s.nameAr.includes(q) ||
        String(s.number) === q
      );
    });
  }, [filter, query, cachedSet]);

  if (activeSurahNumber !== null) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setActiveSurahNumber(null);
                setSurahData(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Surahs</span>
            </button>
            {surahData ? (
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                  {surahData.number}. {surahData.englishName}
                </h1>
                <span className="font-arabic text-2xl text-[#9E7428] dark:text-[#D2AB5D]" dir="rtl">
                  {surahData.nameAr}
                </span>
              </div>
            ) : (
              <h1 className="font-display text-2xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Surah {activeSurahNumber}
              </h1>
            )}
            {surahData && (
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                {surahData.englishNameTranslation} · {surahData.numberOfAyahs} ayahs ·{' '}
                <span className="text-[#1F6B54] dark:text-[#57B593] font-medium">
                  {dataSource === 'cache' ? 'Loaded offline from device' : 'Saved offline on device'}
                </span>
              </p>
            )}
          </div>

          {surahData && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={audioCaching.active || parental.offlineOnlyAudio}
                onClick={() => void handleCacheSurahAudio()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {audioCaching.active
                    ? `Saving ${audioCaching.done}/${audioCaching.total}`
                    : 'Save Audio Offline'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handleRemoveOfflineCopy()}
                aria-label="Remove offline copy"
                title="Remove offline copy from device"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3 py-2 text-xs text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#8C2D53] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Reading Controls & Quick Arabic Font Switcher */}
        {surahData && (
          <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setWordMode((v) => !v)}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer border ${
                  wordMode
                    ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                    : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                }`}
              >
                Word-by-Word
              </button>
              <button
                type="button"
                onClick={() => setShowTranslit((v) => !v)}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer border ${
                  showTranslit
                    ? 'border-[#9E7428]/60 bg-[#ECE4D3] dark:bg-[#26231E] text-[#1C1A17] dark:text-[#F3EDE0]'
                    : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                }`}
              >
                Transliteration
              </button>
              <button
                type="button"
                onClick={() => setShowUr((v) => !v)}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer border ${
                  showUr
                    ? 'border-[#9E7428]/60 bg-[#ECE4D3] dark:bg-[#26231E] text-[#1C1A17] dark:text-[#F3EDE0]'
                    : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                }`}
              >
                Urdu
              </button>
              <button
                type="button"
                onClick={() => setShowEn((v) => !v)}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer border ${
                  showEn
                    ? 'border-[#9E7428]/60 bg-[#ECE4D3] dark:bg-[#26231E] text-[#1C1A17] dark:text-[#F3EDE0]'
                    : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                }`}
              >
                English
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <span>Arabic font:</span>
              <select
                value={display.arabicFont ?? 'amiri-quran'}
                onChange={(e) =>
                  onUpdateDisplay({
                    ...display,
                    arabicFont: e.target.value as ArabicFontId,
                  })
                }
                className="rounded-md border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-2.5 py-1.5 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0]"
              >
                {ARABIC_FONT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {(audioNote || audioCaching.msg) && (
          <p className="text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">
            {audioCaching.msg || audioNote}
          </p>
        )}

        {loading && (
          <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-10 text-center text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Loading Surah words (auto-timeout after 7.5s on slow Wi-Fi)...
          </div>
        )}

        {!loading && loadError && (
          <div className="rounded-xl border border-[#9E7428]/50 bg-[#ECE4D3]/70 dark:bg-[#26231E] p-6 space-y-3">
            <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0] flex items-center gap-2">
              <WifiOff className="h-4 w-4 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
              <span>{loadError}</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void openSurah(activeSurahNumber)}
                className="rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-3.5 py-2 text-xs font-medium cursor-pointer"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSurahNumber(null);
                  setFilter('saved');
                }}
                className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3.5 py-2 text-xs text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
              >
                View Saved Offline ({cachedNumbers.length})
              </button>
            </div>
          </div>
        )}

        {/* Ayahs & Interactive Word-by-Word Grid */}
        {surahData && !loading && (
          <div className="space-y-4">
            {surahData.ayahs.map((ayah) => {
              const isPlaying = activeAyahNum === ayah.numberInSurah;
              return (
                <article
                  key={ayah.numberInSurah}
                  className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                    <span className="font-medium tabular-nums">
                      Ayah {surahData.number}:{ayah.numberInSurah}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handlePlayAyah(ayah)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                        isPlaying
                          ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                      }`}
                    >
                      {isPlaying ? (
                        <>
                          <Square className="h-3 w-3" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Play Ayah</span>
                        </>
                      )}
                    </button>
                  </div>

                  {wordMode ? (
                    <div className="flex flex-wrap gap-2.5" dir="rtl">
                      {ayah.words.map((word) => {
                        const selected = activeWordId === word.id;
                        return (
                          <button
                            key={word.id}
                            type="button"
                            onClick={() => void handlePlayWord(word)}
                            className={`rounded-xl border px-3 py-2 text-center transition-colors cursor-pointer min-w-[68px] ${
                              selected
                                ? 'border-[#9E7428] bg-[#ECE4D3] dark:bg-[#26231E]'
                                : 'border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/60 dark:bg-[#141210]/60 hover:border-[#9E7428]/60'
                            }`}
                          >
                            <span
                              className="block font-quran text-[#1C1A17] dark:text-[#F3EDE0]"
                              style={{ fontSize: `${1.85 * Math.min(1.3, display.arabicScale)}rem` }}
                            >
                              {word.textUthmani}
                            </span>
                            {showTranslit && word.transliteration && (
                              <span
                                className="block text-[11px] font-medium text-[#9E7428] dark:text-[#D2AB5D] mt-0.5"
                                dir="ltr"
                              >
                                {word.transliteration}
                              </span>
                            )}
                            {showEn && word.translationEn && (
                              <span
                                className="block text-[10px] text-[#5C5449] dark:text-[#B8AF9E] max-w-[110px] truncate mx-auto"
                                dir="ltr"
                              >
                                {word.translationEn}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p
                      className="font-quran text-right text-[#1C1A17] dark:text-[#F3EDE0]"
                      dir="rtl"
                      style={{ fontSize: `${1.95 * Math.min(1.35, display.arabicScale)}rem` }}
                    >
                      {ayah.textAr}
                    </p>
                  )}

                  {(showUr || showEn || Boolean(ayah.textExtra)) && (
                    <div className="pt-3 border-t border-[#ECE4D3] dark:border-[#2A2620] space-y-2">
                      {showUr && ayah.textUr && (
                        <p
                          className="font-urdu text-right text-sm sm:text-base text-[#1C1A17] dark:text-[#F3EDE0]"
                          dir="rtl"
                        >
                          {ayah.textUr}
                        </p>
                      )}
                      {showEn && ayah.textEn && (
                        <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] leading-relaxed">
                          {ayah.textEn}
                        </p>
                      )}
                      {ayah.textExtra && (() => {
                        const wl = getWorldLanguageOption(display.worldLanguage);
                        return (
                          <div className="pt-1.5 border-t border-[#ECE4D3]/70 dark:border-[#2A2620]/70">
                            <p className="text-[10px] font-medium text-[#9E7428] dark:text-[#D2AB5D] mb-0.5">
                              {wl.name} ({wl.nativeName})
                            </p>
                            <p
                              dir={wl.rtl ? 'rtl' : 'ltr'}
                              className={`text-sm text-[#1C1A17] dark:text-[#F3EDE0] leading-relaxed ${
                                wl.rtl ? 'text-right font-urdu' : ''
                              }`}
                            >
                              {ayah.textExtra}
                            </p>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Surahs &amp; Offline Words
          </h1>
          <p className="mt-1 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Practice real Quran Surahs word by word with zero API keys. Active translations:{' '}
            <strong className="font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
              {getUrduTranslationLabel(display.urduTranslation)}
            </strong>{' '}
            &amp;{' '}
            <strong className="font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
              {getEnglishTranslationLabel(display.englishTranslation)}
            </strong>{' '}
            (change in Settings).
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F6B54] dark:text-[#57B593] tabular-nums whitespace-nowrap">
          <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
          <span>
            {cachedNumbers.length} {cachedNumbers.length === 1 ? 'Surah' : 'Surahs'} saved offline
          </span>
        </span>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-[#5C5449] dark:text-[#B8AF9E] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Surah by name or number..."
            className="w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] pl-9 pr-3 py-2 text-sm text-[#1C1A17] dark:text-[#F3EDE0]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#ECE4D3] dark:bg-[#26231E] self-start sm:self-auto">
          {(
            [
              { id: 'short', label: 'Kids / Short' },
              { id: 'saved', label: `Saved Offline (${cachedNumbers.length})` },
              { id: 'all', label: 'All (114)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0]'
                  : 'text-[#5C5449] dark:text-[#B8AF9E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {!isOnline && cachedNumbers.length === 0 && (
        <div className="rounded-xl border border-[#9E7428]/50 bg-[#ECE4D3]/60 dark:bg-[#26231E] p-5 text-sm text-[#1C1A17] dark:text-[#F3EDE0]">
          You are offline right now. Connect briefly once to open any Surah—after that, its words, transliteration, Urdu, and English stay readable offline permanently.
        </div>
      )}

      {filteredCatalog.length === 0 ? (
        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-8 text-center text-sm text-[#5C5449] dark:text-[#B8AF9E]">
          {filter === 'saved'
            ? 'No Surahs saved offline yet. Open any Surah while online to cache its words automatically.'
            : 'No Surahs matched your search.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCatalog.map((surah) => {
            const isSaved = cachedSet.has(surah.number);
            return (
              <button
                key={surah.number}
                type="button"
                onClick={() => void openSurah(surah.number)}
                className="group text-left rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 hover:border-[#9E7428] dark:hover:border-[#D2AB5D] transition-colors flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                      Surah {surah.number} · {surah.ayahs} ayahs
                    </p>
                    <h2 className="mt-1 font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0] group-hover:text-[#9E7428] dark:group-hover:text-[#D2AB5D]">
                      {surah.englishName}
                    </h2>
                    <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{surah.meaning}</p>
                  </div>
                  <span className="font-arabic text-2xl text-[#1C1A17] dark:text-[#F3EDE0]" dir="rtl">
                    {surah.nameAr}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#ECE4D3] dark:border-[#2A2620] flex items-center justify-between text-xs">
                  {isSaved ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#1F6B54] dark:text-[#57B593]">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Saved offline</span>
                    </span>
                  ) : (
                    <span className="text-[#5C5449] dark:text-[#B8AF9E]">
                      Tap to open &amp; cache
                    </span>
                  )}
                  <span className="font-medium text-[#9E7428] dark:text-[#D2AB5D]">Read</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
