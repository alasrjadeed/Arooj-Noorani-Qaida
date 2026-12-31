import React, { useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Download,
  Globe,
  Info,
  Languages,
  Monitor,
  Moon,
  Palette,
  ShieldCheck,
  Smartphone,
  Sun,
  Tablet,
  Tv,
  Type,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { QAIDA_LESSONS } from '../data/qaidaLessons';
import {
  ASR_SCHOOLS,
  DEFAULT_ASR_SCHOOL,
  DEFAULT_EN_EDITION,
  DEFAULT_PRAYER_METHOD,
  DEFAULT_UR_EDITION,
  DEFAULT_WORLD_LANGUAGE,
  DEVICE_EDITIONS,
  ENGLISH_TRANSLATIONS,
  PRAYER_METHODS,
  SCHOOL_OF_THOUGHT_PRESETS,
  URDU_TRANSLATIONS,
  WORLD_LANGUAGES,
  getAsrSchoolLabel,
  getEnglishTranslationLabel,
  getPrayerMethodLabel,
  getUrduTranslationLabel,
  getWorldLanguageOption,
} from '../data/islamicSettings';
import { QARI_RECITERS } from '../data/qariAudio';
import type {
  DeviceEdition,
  DisplaySettings,
  EnglishTranslationId,
  LanguageCode,
  ParentalSettings,
  ThemePreference,
  UrduTranslationId,
  WorldLanguageId,
} from '../types';
import { ARABIC_FONT_OPTIONS, UI_FONT_OPTIONS, URDU_FONT_OPTIONS } from '../utils/fonts';
import {
  getVoiceAvailability,
  playTtsPreview,
  preloadLessonVoices,
  speakQariById,
  speakText,
  stopSpeaking,
  type VoiceAvailability,
} from '../utils/voiceEngine';
import { rememberUrduAudioChoice } from '../utils/quranPrefs';
import { BrandLogo } from './BrandLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  theme: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  display: DisplaySettings;
  onUpdateDisplay: (next: DisplaySettings) => void;
  parental: ParentalSettings;
  onUpdateParental: (next: ParentalSettings) => void;
  isOnline: boolean;
  onOpenPdfBook: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  onChangeTheme,
  display,
  onUpdateDisplay,
  parental,
  onUpdateParental,
  isOnline,
  onOpenPdfBook,
}) => {
  type SettingsCategory =
    | 'appearance'
    | 'voice'
    | 'fonts'
    | 'translations'
    | 'languages'
    | 'devices'
    | 'about';
  const [section, setSection] = useState<SettingsCategory>('appearance');
  const CATEGORIES: Array<{
    id: SettingsCategory;
    label: string;
    hint: string;
    Icon: typeof Sun;
  }> = [
    { id: 'appearance', label: 'Theme & Display', hint: 'Light, dark, Tajweedi colors & script size', Icon: Palette },
    { id: 'voice', label: 'Voice & Offline', hint: 'Qari reciters, speech speed & caching', Icon: Volume2 },
    { id: 'fonts', label: 'Reading Fonts', hint: 'Arabic, Urdu & UI typography', Icon: Type },
    { id: 'translations', label: 'Translations & Prayer', hint: 'School of thought, Quran text & Asr', Icon: BookOpen },
    { id: 'languages', label: 'World Languages', hint: 'Extra mother-tongue translations', Icon: Languages },
    { id: 'devices', label: 'Device Editions', hint: 'Web, Android Phone, Tablet & TV', Icon: Monitor },
    { id: 'about', label: 'About & Icons', hint: 'Brand story, PDF book & icon set', Icon: Info },
  ];
  const activeCategory = CATEGORIES.find((c) => c.id === section) ?? CATEGORIES[0];
  const [voices, setVoices] = useState<VoiceAvailability>(() => getVoiceAvailability());
  const [testingLang, setTestingLang] = useState<LanguageCode | null>(null);
  const [voiceTestStatus, setVoiceTestStatus] = useState('');
  const [testingWorld, setTestingWorld] = useState(false);
  const [worldTestMsg, setWorldTestMsg] = useState('');
  const [copiedEdition, setCopiedEdition] = useState<DeviceEdition | null>(null);
  const [preloadState, setPreloadState] = useState<{
    active: boolean;
    done: number;
    total: number;
    msg: string;
  }>({ active: false, done: 0, total: 0, msg: '' });

  const stopWorldPreview = () => stopSpeaking();

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const handleTestWorldLanguage = async (langId: WorldLanguageId) => {
    const opt = getWorldLanguageOption(langId);
    if (opt.id === 'none') return;
    stopWorldPreview();
    stopSpeaking();
    if (!opt.ttsSupported) {
      setWorldTestMsg(
        `${opt.name} Quran translation (${opt.translatorName}) is active for reading. For live audio, use Arabic Qari recitation or your device voice.`
      );
      return;
    }
    if (parental.offlineOnlyAudio || !isOnline) {
      setWorldTestMsg('Switch off strict offline mode while online once to preview & cache this voice.');
      return;
    }
    setTestingWorld(true);
    setWorldTestMsg(`Loading ${opt.name} natural greeting...`);
    try {
      const ok = await playTtsPreview(opt.greetingText, opt.id, {
        onEnd: () => setTestingWorld(false),
      });
      setTestingWorld(false);
      setWorldTestMsg(
        ok
          ? `${opt.name} (${opt.nativeName}) natural voice played.`
          : `${opt.name} voice preview is temporarily unavailable.`
      );
    } catch {
      stopWorldPreview();
      setTestingWorld(false);
      setWorldTestMsg(`${opt.name} voice preview timed out or is temporarily unavailable.`);
    }
  };

  const handleCopyEditionUrl = async (edition: DeviceEdition, param: string) => {
    const url = `${window.location.origin}/${param}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedEdition(edition);
      window.setTimeout(() => setCopiedEdition(null), 2000);
    } catch {
      setCopiedEdition(null);
    }
  };

  const handleTestVoice = async (code: LanguageCode, sample: string) => {
    setTestingLang(code);
    if (code === 'ar') {
      setVoiceTestStatus('Playing real Qari recitation (Bismillah)...');
      const qariRes = await speakQariById('bismillah', parental.reciter, parental.speechRate, {
        offlineOnly: parental.offlineOnlyAudio,
        onEnd: () => setTestingLang(null),
      });
      if (qariRes) {
        setTestingLang(null);
        setVoiceTestStatus(qariRes.message ?? 'Real Qari test finished.');
        return;
      }
    }
    setVoiceTestStatus(`Testing ${code === 'ar' ? 'Arabic' : code === 'ur' ? 'Urdu' : 'English'} natural voice...`);
    const res = await speakText(sample, code, parental.speechRate, {
      offlineOnly: parental.offlineOnlyAudio,
      onEnd: () => setTestingLang(null),
    });
    setTestingLang(null);
    setVoiceTestStatus(res.message ?? (res.ok ? 'Voice test finished.' : 'Voice unavailable.'));
  };

  const handlePreloadLessonOne = async () => {
    if (preloadState.active) return;
    const lesson1 = QAIDA_LESSONS[0];
    setPreloadState({ active: true, done: 0, total: lesson1.tiles.length * 3, msg: 'Caching Lesson 1 voices offline...' });
    const res = await preloadLessonVoices(lesson1.tiles, ['ar', 'ur', 'en'], parental.reciter, (done, total) => {
      setPreloadState({ active: true, done, total, msg: `Caching ${done}/${total} clips...` });
    });
    setPreloadState({
      active: false,
      done: res.cached,
      total: res.total,
      msg: `Ready offline: ${res.cached} of ${res.total} Arabic, Urdu & English clips cached.`,
    });
  };

  useEffect(() => {
    const refresh = () => setVoices(getVoiceAvailability());
    refresh();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refresh);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', refresh);
    }
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Personalize appearance, Tajweedi coloring, voice playback, offline installation, and brand details.
          </p>
        </div>

        <nav
          aria-label="Settings categories"
          className="flex gap-2 overflow-x-auto pb-2 -mb-2 w-full sm:w-auto snap-x"
        >
          {CATEGORIES.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={(e) => {
                setSection(id);
                e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
              }}
              aria-current={section === id ? 'page' : undefined}
              className={`snap-start shrink-0 inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                section === id
                  ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                  : 'border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2 text-xs text-[#9E7428] dark:text-[#D2AB5D]">
        <activeCategory.Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="font-semibold">{activeCategory.label}</span>
        <span className="text-[#5C5449] dark:text-[#B8AF9E]">· {activeCategory.hint}</span>
      </div>

      {section === 'appearance' && (
        <>
          {/* Appearance & Theme */}
          <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Theme
              </h2>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                The sanctuary arch logo switches automatically between warm parchment and deep charcoal.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: 'light', label: 'Light', Icon: Sun },
                  { id: 'dark', label: 'Dark', Icon: Moon },
                  { id: 'system', label: 'Auto', Icon: Monitor },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={`flex flex-col items-center gap-2 rounded-xl border py-3.5 text-xs font-medium cursor-pointer transition-colors ${
                    theme === id
                      ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="pt-4 border-t border-[#ECE4D3] dark:border-[#2A2620] space-y-3">
              <h3 className="font-display text-base font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Qaida Reading Display
              </h3>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">Colorful Tajweedi letters</p>
                  <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Green heavy, plum throat, amber Qalqalah, blue Ghunnah</p>
                </div>
                <input
                  type="checkbox"
                  checked={display.colorfulMode}
                  onChange={(e) => onUpdateDisplay({ ...display, colorfulMode: e.target.checked })}
                  className="h-4 w-4 accent-[#9E7428]"
                />
              </label>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">Show transliteration on tiles</span>
                <input
                  type="checkbox"
                  checked={display.showTransliteration}
                  onChange={(e) => onUpdateDisplay({ ...display, showTransliteration: e.target.checked })}
                  className="h-4 w-4 accent-[#9E7428]"
                />
              </label>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">Show Urdu letter names</span>
                <input
                  type="checkbox"
                  checked={display.showUrduNames}
                  onChange={(e) => onUpdateDisplay({ ...display, showUrduNames: e.target.checked })}
                  className="h-4 w-4 accent-[#9E7428]"
                />
              </label>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">Show Hijjay spelling guide</span>
                <input
                  type="checkbox"
                  checked={display.showHijjay}
                  onChange={(e) => onUpdateDisplay({ ...display, showHijjay: e.target.checked })}
                  className="h-4 w-4 accent-[#9E7428]"
                />
              </label>
              <label className="block space-y-2 pt-2">
                <div className="flex justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                  <span>Arabic script size</span>
                  <span className="font-medium text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
                    {Math.round(display.arabicScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={1.4}
                  step={0.05}
                  value={display.arabicScale}
                  onChange={(e) => onUpdateDisplay({ ...display, arabicScale: Number(e.target.value) })}
                  className="w-full accent-[#9E7428]"
                />
              </label>
            </div>
          </div>
        </>
      )}

      {section === 'voice' && (
        <>
          {/* Voice Engines & Offline PWA */}
          <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                  Free Voice Engine &amp; Offline
                </h2>
                <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                  No API keys required. Plays natural human Arabic, Urdu &amp; English voices via local proxy with automatic offline caching.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] whitespace-nowrap">
                {isOnline ? (
                  <>
                    <Wifi className="h-4 w-4 text-[#1F6B54] dark:text-[#57B593]" aria-hidden="true" />
                    <span>Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-4 w-4 text-[#A66212] dark:text-[#F0AE59]" aria-hidden="true" />
                    <span>Offline</span>
                  </>
                )}
              </span>
            </div>

            <div className="space-y-2 pb-3 border-b border-[#ECE4D3] dark:border-[#2A2620]">
              <p className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
                Preferred Quran Reciter (Real Recorded Voice)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {QARI_RECITERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onUpdateParental({ ...parental, reciter: r.id })}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                      parental.reciter === r.id
                        ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                        : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                    }`}
                  >
                    <p className="text-xs font-medium truncate">{r.name}</p>
                    <p className="text-[11px] opacity-75 truncate">{r.style}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pb-3 border-b border-[#ECE4D3] dark:border-[#2A2620]">
              <p className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
                Natural Voice Speed (tuned to avoid robotic sound)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { rate: 0.78, label: 'Gentle', sub: 'Slow teacher' },
                    { rate: 1.0, label: 'Natural', sub: '1.0× human' },
                    { rate: 1.08, label: 'Fluent', sub: 'Brisk reading' },
                  ] as const
                ).map((preset) => {
                  const selected =
                    preset.rate === 0.78
                      ? parental.speechRate <= 0.85
                      : preset.rate === 1.0
                      ? parental.speechRate > 0.85 && parental.speechRate <= 1.04
                      : parental.speechRate > 1.04;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onUpdateParental({ ...parental, speechRate: preset.rate })}
                      className={`rounded-lg border px-2.5 py-2 text-center transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                      }`}
                    >
                      <p className="text-xs font-medium">{preset.label}</p>
                      <p className="text-[11px] opacity-75">{preset.sub}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-[#ECE4D3] dark:divide-[#2A2620]">
              {(
                [
                  {
                    code: 'ar' as const,
                    label: 'Arabic Qari & 29 Letters (Real audio)',
                    voice: '29 human letters + 5 Qaris (Husary, Alafasy, Minshawi, Al-Muaiqly, Al-Ghamadi)',
                    sample: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ',
                  },
                  {
                    code: 'ur' as const,
                    label: 'Urdu voice (ur-PK)',
                    voice: 'Natural human MP3 + offline cache',
                    sample: 'عروج نورانی قاعدہ میں خوش آمدید',
                  },
                  {
                    code: 'en' as const,
                    label: 'English voice (en-US)',
                    voice: 'Natural human MP3 + offline cache',
                    sample: 'Welcome to Arooj Noorani Qaida.',
                  },
                ]
              ).map((item) => (
                <div key={item.code} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">{item.label}</p>
                    <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] truncate">{item.voice}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleTestVoice(item.code, item.sample)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer shrink-0 transition-colors ${
                      testingLang === item.code
                        ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                        : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{testingLang === item.code ? 'Playing' : 'Test'}</span>
                  </button>
                </div>
              ))}
            </div>

            {voiceTestStatus && (
              <p className="text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">
                {voiceTestStatus}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Pre-save all 29 letters (Arabic, Urdu &amp; English) for airplane / offline mode.
              </div>
              <button
                type="button"
                disabled={preloadState.active || parental.offlineOnlyAudio}
                onClick={() => void handlePreloadLessonOne()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-1.5 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {preloadState.active
                    ? `Caching ${preloadState.done}/${preloadState.total}`
                    : 'Cache Lesson 1 Offline'}
                </span>
              </button>
            </div>
            {preloadState.msg && (
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{preloadState.msg}</p>
            )}

            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Voice recognition support on this browser:{' '}
              <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">
                {voices.recognitionSupported ? 'Available (Chrome / Edge / Safari)' : 'Unavailable — self-practice mode active'}
              </strong>
            </p>

            <div className="pt-4 border-t border-[#ECE4D3] dark:border-[#2A2620] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">Install for Offline Use</p>
                <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Mobile, Desktop &amp; Android TV</p>
              </div>
              <PWAInstallButton />
            </div>
          </div>
        </>
      )}

      {section === 'fonts' && (
        <>
          {/* Free Reading Fonts Picker (Arabic, Urdu & English/UI) */}
          <div className="lg:col-span-2 rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Free Reading Fonts
              </h2>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Choose your favorite open-source fonts for Quranic Arabic, Urdu, and English. Fonts are cached automatically for offline reading.
              </p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
                Arabic &amp; Quranic Script ({ARABIC_FONT_OPTIONS.length} free fonts)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ARABIC_FONT_OPTIONS.map((font) => {
                  const selected = (display.arabicFont ?? 'amiri-quran') === font.id;
                  return (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => onUpdateDisplay({ ...display, arabicFont: font.id })}
                      className={`rounded-xl border p-4 text-left transition-colors cursor-pointer space-y-1.5 ${
                        selected
                          ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/70 dark:bg-[#26231E]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent hover:border-[#9E7428]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                          {font.label}
                        </span>
                        {selected && (
                          <span className="text-[10px] font-medium text-[#9E7428] dark:text-[#D2AB5D]">
                            Active
                          </span>
                        )}
                      </div>
                      <p
                        className="text-xl text-right text-[#1C1A17] dark:text-[#F3EDE0] leading-loose"
                        dir="rtl"
                        style={{ fontFamily: font.cssFamily }}
                      >
                        {font.sample}
                      </p>
                      <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
                        {font.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-[#ECE4D3] dark:border-[#2A2620]">
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
                  Urdu Script ({URDU_FONT_OPTIONS.length} free fonts)
                </p>
                <div className="space-y-2">
                  {URDU_FONT_OPTIONS.map((font) => {
                    const selected = (display.urduFont ?? 'noto-nastaliq') === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => onUpdateDisplay({ ...display, urduFont: font.id })}
                        className={`w-full rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/70 dark:bg-[#26231E]'
                            : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent hover:border-[#9E7428]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                            {font.label}
                          </span>
                          <span className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
                            {selected ? 'Active' : font.description}
                          </span>
                        </div>
                        <p
                          className="mt-1 text-base text-right text-[#1C1A17] dark:text-[#F3EDE0] leading-loose"
                          dir="rtl"
                          style={{ fontFamily: font.cssFamily }}
                        >
                          {font.sample}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
                  English &amp; Interface ({UI_FONT_OPTIONS.length} free fonts)
                </p>
                <div className="space-y-2">
                  {UI_FONT_OPTIONS.map((font) => {
                    const selected = (display.uiFont ?? 'editorial') === font.id;
                    return (
                      <button
                        key={font.id}
                        type="button"
                        onClick={() => onUpdateDisplay({ ...display, uiFont: font.id })}
                        className={`w-full rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/70 dark:bg-[#26231E]'
                            : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent hover:border-[#9E7428]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                            {font.label}
                          </span>
                          <span className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
                            {selected ? 'Active' : font.description}
                          </span>
                        </div>
                        <p
                          className="mt-1 text-sm text-[#1C1A17] dark:text-[#F3EDE0]"
                          style={{ fontFamily: font.cssFamily }}
                        >
                          {font.sample}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {section === 'translations' && (
        <>
          {/* School of Thought, Manual Quran Translations, Prayer Method & Asr School */}
          <div className="lg:col-span-2 rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                School of Thought, Translations &amp; Prayer Method
              </h2>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Choose a preset or manually set your Urdu/English Quran translations, prayer calculation authority, and Asr juristic school. Saved locally on this device and included in mobile backups.
              </p>
            </div>

            {/* Quick School of Thought Presets */}
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
                Quick School of Thought Presets
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {SCHOOL_OF_THOUGHT_PRESETS.map((preset) => {
                  const activeEn = display.englishTranslation ?? DEFAULT_EN_EDITION;
                  const activeUr = display.urduTranslation ?? DEFAULT_UR_EDITION;
                  const activeMethod = display.prayerMethod ?? DEFAULT_PRAYER_METHOD;
                  const activeAsr = display.asrSchool ?? DEFAULT_ASR_SCHOOL;
                  const isMatch =
                    activeEn === preset.englishTranslation &&
                    activeUr === preset.urduTranslation &&
                    activeMethod === preset.prayerMethod &&
                    activeAsr === preset.asrSchool;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        rememberUrduAudioChoice(preset.urduTranslation);
                        onUpdateDisplay({
                          ...display,
                          englishTranslation: preset.englishTranslation,
                          urduTranslation: preset.urduTranslation,
                          prayerMethod: preset.prayerMethod,
                          asrSchool: preset.asrSchool,
                        });
                      }}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        isMatch
                          ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428]/60 hover:bg-[#ECE4D3]/60 dark:hover:bg-[#26231E]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{preset.label}</p>
                      <p className="text-[11px] opacity-75 mt-0.5">{preset.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual Override Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[#ECE4D3] dark:border-[#2A2620]">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
                  Urdu Quran Translation (Manual)
                </span>
                <select
                  value={display.urduTranslation ?? DEFAULT_UR_EDITION}
                  onChange={(e) => {
                    const nextUrdu = e.target.value as UrduTranslationId;
                    rememberUrduAudioChoice(nextUrdu);
                    onUpdateDisplay({ ...display, urduTranslation: nextUrdu });
                  }}
                  className="w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2.5 text-sm text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
                >
                  {URDU_TRANSLATIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} — {tr.schoolNote}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E] font-urdu text-right" dir="rtl">
                  {URDU_TRANSLATIONS.find(
                    (t) => t.id === (display.urduTranslation ?? DEFAULT_UR_EDITION)
                  )?.scholar ?? ''}
                </p>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
                  English Quran Translation (Manual)
                </span>
                <select
                  value={display.englishTranslation ?? DEFAULT_EN_EDITION}
                  onChange={(e) =>
                    onUpdateDisplay({
                      ...display,
                      englishTranslation: e.target.value as EnglishTranslationId,
                    })
                  }
                  className="w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2.5 text-sm text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
                >
                  {ENGLISH_TRANSLATIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.name} — {tr.schoolNote}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
                  {ENGLISH_TRANSLATIONS.find(
                    (t) => t.id === (display.englishTranslation ?? DEFAULT_EN_EDITION)
                  )?.scholar ?? ''}
                </p>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
                  Prayer Calculation Method
                </span>
                <select
                  value={display.prayerMethod ?? DEFAULT_PRAYER_METHOD}
                  onChange={(e) =>
                    onUpdateDisplay({
                      ...display,
                      prayerMethod: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2.5 text-sm text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
                >
                  {PRAYER_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.angles})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
                  {PRAYER_METHODS.find(
                    (m) => m.id === (display.prayerMethod ?? DEFAULT_PRAYER_METHOD)
                  )?.region ?? ''}
                </p>
              </label>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E]">
                  Asr Juristic School (Madhab)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ASR_SCHOOLS.map((school) => {
                    const selected = (display.asrSchool ?? DEFAULT_ASR_SCHOOL) === school.id;
                    return (
                      <button
                        key={school.id}
                        type="button"
                        onClick={() =>
                          onUpdateDisplay({
                            ...display,
                            asrSchool: school.id,
                          })
                        }
                        className={`rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                            : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                        }`}
                      >
                        <p className="text-xs font-semibold">{school.shortLabel}</p>
                        <p className="text-[11px] opacity-75 mt-0.5 leading-snug">{school.detail}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/70 dark:bg-[#141210] px-4 py-3 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Active setup:{' '}
              <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">
                {getUrduTranslationLabel(display.urduTranslation)}
              </strong>{' '}
              (UR) ·{' '}
              <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">
                {getEnglishTranslationLabel(display.englishTranslation)}
              </strong>{' '}
              (EN) ·{' '}
              <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">
                {getPrayerMethodLabel(display.prayerMethod)}
              </strong>{' '}
              · Asr:{' '}
              <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">
                {getAsrSchoolLabel(display.asrSchool)}
              </strong>
              . Applies immediately in Surahs &amp; Advance Quran Sanctuary.
            </div>
          </div>
        </>
      )}

      {section === 'languages' && (
        <>
          {/* World Languages for Muslim Children Worldwide */}
          <div className="lg:col-span-2 rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0] inline-flex items-center gap-2">
                  <Globe className="h-5 w-5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                  <span>World Languages for Muslim Children</span>
                </h2>
                <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] mt-1">
                  Add an extra mother-tongue Quran translation alongside Arabic, Urdu &amp; English for children in Indonesia, Turkey, Bangladesh, Malaysia, France, Spain, Iran, India, Russia &amp; Germany.
                </p>
              </div>
              {(display.worldLanguage ?? DEFAULT_WORLD_LANGUAGE) !== 'none' && (
                <button
                  type="button"
                  disabled={testingWorld}
                  onClick={() => void handleTestWorldLanguage(display.worldLanguage ?? 'none')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-3.5 py-2 text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-60"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{testingWorld ? 'Playing...' : 'Test Greeting Voice'}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {WORLD_LANGUAGES.map((lang) => {
                const selected = (display.worldLanguage ?? DEFAULT_WORLD_LANGUAGE) === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => {
                      onUpdateDisplay({ ...display, worldLanguage: lang.id });
                      setWorldTestMsg('');
                    }}
                    className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                        : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428]/60 hover:bg-[#ECE4D3]/60 dark:hover:bg-[#26231E]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{lang.name}</span>
                      <span className="text-[11px] opacity-80">{lang.nativeName}</span>
                    </div>
                    <p className="text-[11px] opacity-75 mt-0.5 truncate">
                      {lang.region}
                      {lang.id !== 'none' && !lang.ttsSupported ? ' · Text translation' : ''}
                    </p>
                  </button>
                );
              })}
            </div>

            {worldTestMsg && (
              <p className="text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">{worldTestMsg}</p>
            )}
          </div>
        </>
      )}

      {section === 'devices' && (
        <>
          {/* Separate Device Editions: Web, Android Phone, Android Tablet & Android TV */}
          <div className="lg:col-span-2 rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Device Editions (Web · Android Phone · Tablet · TV)
              </h2>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] mt-1">
                Switch layout immediately for any screen or copy a dedicated install link for Android Phone, Android Tablet, or 10-foot Android TV remote control. Zero API keys or app-store login required.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {DEVICE_EDITIONS.map((ed) => {
                const selected = (display.deviceEdition ?? 'auto') === ed.id;
                const Icon =
                  ed.id === 'web'
                    ? Monitor
                    : ed.id === 'phone'
                    ? Smartphone
                    : ed.id === 'tablet'
                    ? Tablet
                    : ed.id === 'tv'
                    ? Tv
                    : BarChart3;
                return (
                  <div
                    key={ed.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                      selected
                        ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/80 dark:bg-[#26231E]'
                        : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateDisplay({ ...display, deviceEdition: ed.id })}
                      className="text-left cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon
                          className={`h-5 w-5 ${
                            selected
                              ? 'text-[#9E7428] dark:text-[#D2AB5D]'
                              : 'text-[#5C5449] dark:text-[#B8AF9E]'
                          }`}
                          aria-hidden="true"
                        />
                        {selected && (
                          <span className="text-[10px] font-semibold text-[#9E7428] dark:text-[#D2AB5D]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                        {ed.shortLabel}
                      </p>
                      <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E] leading-snug">
                        {ed.subtitle}
                      </p>
                    </button>

                    {ed.urlParam && (
                      <button
                        type="button"
                        onClick={() => void handleCopyEditionUrl(ed.id, ed.urlParam)}
                        className="text-[11px] font-medium text-[#9E7428] dark:text-[#D2AB5D] hover:underline text-left cursor-pointer"
                      >
                        {copiedEdition === ed.id ? 'Link copied!' : `Copy ${ed.urlParam} link`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#ECE4D3] dark:border-[#2A2620] text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-[#1F6B54] dark:text-[#57B593]" aria-hidden="true" />
                <span>Verified zero API keys required across Web, Phone, Tablet &amp; TV</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                <span>Android TV supports Arrow-key D-pad navigation</span>
              </span>
            </div>
          </div>
        </>
      )}

      {section === 'about' && (
        /* About Page featuring live theme-switching sanctuary arch logo & full icon set */
        <div className="space-y-8">
          <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-8 flex flex-col md:flex-row items-center gap-8">
            <BrandLogo size={116} variant="auto" />
            <div className="space-y-3 text-center md:text-left">
              <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
                About Arooj Noorani Qaida
              </p>
              <h2 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Arooj Noorani Qaida
              </h2>
              <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] max-w-2xl leading-relaxed">
                A thoughtful, ad-free learning companion built around the classic 32-page colorful Tajweedi Noorani Qaida syllabus. The emblem pairs a pointed sanctuary arch with a crescent moon and eight-point star in warm parchment and deep charcoal, adapting automatically between light and dark themes.
              </p>
              <div className="pt-2 flex flex-wrap justify-center md:justify-start gap-3">
                <button
                  type="button"
                  onClick={onOpenPdfBook}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>Open Redesigned Qaida Book</span>
                </button>
                <PWAInstallButton compact />
              </div>

              <div className="pt-4 mt-2 border-t border-[#ECE4D3] dark:border-[#2A2620] text-xs text-[#5C5449] dark:text-[#B8AF9E] space-y-1">
                <p>
                  An effort from{' '}
                  <a
                    href="http://www.alasarjadeed.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#9E7428] dark:text-[#D2AB5D] underline underline-offset-2 hover:opacity-80 transition-opacity"
                  >
                    AL ASAR JADEED
                  </a>
                </p>
                <p>Built with the help of Google Gemini</p>
                <p className="text-[#1C1A17] dark:text-[#F3EDE0]">
                  Free for everyone. Made with love—please keep our parents in your prayers.
                </p>
              </div>
            </div>
          </div>

          {/* Full Icon Set Preview */}
          <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
                Logo, Favicon &amp; Full App Icon Set
              </h3>
              <p className="mt-1 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Live across browser tabs (icon.svg, favicon.ico, PNG favicons), Home header, Settings → About, iOS Apple Touch Icon, and installable mobile/desktop/Android TV launchers.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {[
                { label: 'Light Parchment', src: '/icon-light.svg', meta: 'icon-light.svg' },
                { label: 'Dark Charcoal', src: '/icon-dark.svg', meta: 'icon-dark.svg' },
                { label: 'PWA 192×192', src: '/pwa-192x192.png', meta: '192×192 any' },
                { label: 'PWA 512×512', src: '/pwa-512x512.png', meta: '512×512 any' },
                { label: 'Maskable Icon', src: '/pwa-maskable-512x512.png', meta: 'Safe zone' },
                { label: 'Apple & TV', src: '/apple-touch-icon.png', meta: '180×180 iOS' },
              ].map((icon) => (
                <div
                  key={icon.meta}
                  className="rounded-xl border border-[#ECE4D3] dark:border-[#2A2620] bg-[#F5EFE2]/60 dark:bg-[#141210] p-4 flex flex-col items-center text-center gap-2.5"
                >
                  <img
                    src={icon.src}
                    alt={`${icon.label} icon`}
                    className="h-16 w-16 rounded-xl object-contain"
                  />
                  <div>
                    <p className="text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0]">{icon.label}</p>
                    <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">{icon.meta}</p>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Active favicon files served from root: <code className="text-[#1C1A17] dark:text-[#F3EDE0]">/icon.svg</code>, <code className="text-[#1C1A17] dark:text-[#F3EDE0]">/favicon.ico</code>, <code className="text-[#1C1A17] dark:text-[#F3EDE0]">/favicon-32x32.png</code>, <code className="text-[#1C1A17] dark:text-[#F3EDE0]">/favicon-16x16.png</code>, and <code className="text-[#1C1A17] dark:text-[#F3EDE0]">/tv-icon-512x512.png</code>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
