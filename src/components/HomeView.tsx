import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, BookOpen, Database, Headphones, Lock, Plus, Volume2 } from 'lucide-react';
import { QAIDA_LESSONS, TOTAL_QAIDA_TILES } from '../data/qaidaLessons';
import type { ChildProfile, LanguageCode, ParentalSettings } from '../types';
import { getAdvanceUnlockStatus } from '../utils/advanceUnlock';
import { AVATAR_COLORS, getResumeTarget, getTodayKey } from '../utils/storage';
import { speakQariById, speakText } from '../utils/voiceEngine';
import { BackupActions } from './BackupActions';
import { PWAInstallButton } from './PWAInstallButton';
import { UI_COPY, getUiFontClass, isRtlLanguage } from '../data/uiTranslations';

interface HomeViewProps {
  profile: ChildProfile;
  profiles?: ChildProfile[];
  parental: ParentalSettings;
  isOnline: boolean;
  onSelectProfile?: (id: string) => void;
  onAddProfile?: (name: string, age: number, avatarColor?: string) => void;
  onOpenLesson: (lessonId: number, tileId?: string) => void;
  onOpenPdfBook: () => void;
  onOpenAdvance?: () => void;
  onOpenQuran: () => void;
  onReloadFromBackup: () => void;
}

type LessonFilter = 'all' | 'foundations' | 'vowels' | 'joining' | 'rules';

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  profiles = [],
  parental,
  isOnline,
  onSelectProfile,
  onAddProfile,
  onOpenLesson,
  onOpenPdfBook,
  onOpenAdvance,
  onOpenQuran,
  onReloadFromBackup,
}) => {
  const [filter, setFilter] = useState<LessonFilter>('all');
  const [previewLang, setPreviewLang] = useState<LanguageCode | null>(null);
  const [previewStatus, setPreviewStatus] = useState('');
  const [addingChild, setAddingChild] = useState(false);
  const [quickName, setQuickName] = useState('');

  const lang = parental.defaultLanguage;
  const t = UI_COPY[lang].lessonsPage;
  const isRtl = isRtlLanguage(lang);
  const uiFontClass = getUiFontClass(lang);
  const headingFontClass = lang === 'en' ? 'font-display' : uiFontClass;

  const handlePreviewVoice = async (code: LanguageCode, text: string) => {
    setPreviewLang(code);
    if (code === 'ar') {
      setPreviewStatus('Loading real Qari recitation (Bismillah)...');
      const qariRes = await speakQariById('bismillah', parental.reciter, parental.speechRate, {
        offlineOnly: parental.offlineOnlyAudio,
        onStart: () => setPreviewStatus('Playing real Qari recitation...'),
        onEnd: () => setPreviewLang(null),
      });
      if (qariRes) {
        setPreviewLang(null);
        setPreviewStatus(qariRes.message ?? 'Real Qari recitation complete.');
        return;
      }
    }

    setPreviewStatus(`Loading ${code === 'ar' ? 'Arabic' : code === 'ur' ? 'Urdu' : 'English'} natural voice...`);
    const result = await speakText(text, code, parental.speechRate, {
      offlineOnly: parental.offlineOnlyAudio,
      onStart: () => {
        setPreviewStatus(
          `Speaking ${code === 'ar' ? 'Arabic' : code === 'ur' ? 'Urdu' : 'English'}...`
        );
      },
      onEnd: () => {
        setPreviewLang(null);
      },
    });
    setPreviewLang(null);
    setPreviewStatus(result.message ?? '');
  };

  const today = getTodayKey();
  const todayStats = profile.dailyActivity[today] ?? {
    date: today,
    minutes: 0,
    itemsPracticed: 0,
    starsEarned: 0,
  };

  const masteredCount = useMemo(() => {
    return Object.values(profile.tileProgress).filter((t) => t.mastered).length;
  }, [profile.tileProgress]);

  const resumeTarget = useMemo(
    () => getResumeTarget(profile, parental.lockedLessonIds),
    [profile, parental.lockedLessonIds]
  );

  const advanceStatus = useMemo(
    () => getAdvanceUnlockStatus(profile, parental),
    [profile, parental]
  );

  const handleQuickAddChild = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickName.trim();
    if (!trimmed || !onAddProfile) return;
    onAddProfile(trimmed, 7, AVATAR_COLORS[profiles.length % AVATAR_COLORS.length]);
    setQuickName('');
    setAddingChild(false);
  };

  const filteredLessons = useMemo(() => {
    if (filter === 'all') return QAIDA_LESSONS;
    if (filter === 'foundations') return QAIDA_LESSONS.filter((l) => l.id >= 1 && l.id <= 5);
    if (filter === 'vowels') return QAIDA_LESSONS.filter((l) => l.id >= 6 && l.id <= 9);
    if (filter === 'joining') return QAIDA_LESSONS.filter((l) => l.id >= 10 && l.id <= 16);
    return QAIDA_LESSONS.filter((l) => l.id === 17);
  }, [filter]);

  const overallPercent = Math.round((masteredCount / Math.max(1, TOTAL_QAIDA_TILES)) * 100);

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className={`space-y-12 ${uiFontClass}`}>
      {/* Two-column editorial hero split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-7 sm:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D] tracking-wide">
              {t.kicker(isOnline)}
            </p>
            <h1 className={`${headingFontClass} text-3xl sm:text-5xl font-semibold ${lang === 'ur' ? 'leading-[1.55]' : 'leading-[1.15]'} text-[#1C1A17] dark:text-[#F3EDE0] [text-wrap:balance]`}>
              {t.heroTitle}
            </h1>
            <p className={`text-base text-[#5C5449] dark:text-[#B8AF9E] max-w-xl ${lang === 'ur' ? 'leading-[2.1]' : 'leading-relaxed'}`}>
              {t.heroDesc(profile.name)}
            </p>

            {/* Quick sibling profile switcher */}
            {profiles.length > 0 && onSelectProfile && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {profiles.map((p) => {
                  const active = p.id === profile.id;
                  const color = p.avatarColor ?? AVATAR_COLORS[0];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectProfile(p.id)}
                      className={`inline-flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3] dark:bg-[#26231E] text-[#1C1A17] dark:text-[#F3EDE0]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent text-[#5C5449] dark:text-[#B8AF9E] hover:border-[#9E7428]'
                      }`}
                    >
                      <span
                        className="h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-semibold text-white"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      >
                        {p.name.charAt(0).toUpperCase()}
                      </span>
                      <span>{p.name}</span>
                    </button>
                  );
                })}
                {onAddProfile && !addingChild && (
                  <button
                    type="button"
                    onClick={() => setAddingChild(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#DFD5C2] dark:border-[#322E27] px-2.5 py-1 text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] hover:border-[#9E7428] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{t.addChild}</span>
                  </button>
                )}
                {addingChild && (
                  <form onSubmit={handleQuickAddChild} className="inline-flex items-center gap-1.5">
                    <input
                      type="text"
                      value={quickName}
                      onChange={(e) => setQuickName(e.target.value)}
                      placeholder={t.childNamePlaceholder}
                      maxLength={40}
                      autoFocus
                      className="w-32 rounded-full border border-[#9E7428] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-1 text-xs text-[#1C1A17] dark:text-[#F3EDE0]"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-2.5 py-1 text-xs font-medium cursor-pointer"
                    >
                      {t.add}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingChild(false);
                        setQuickName('');
                      }}
                      className="text-xs text-[#5C5449] dark:text-[#B8AF9E] px-1 cursor-pointer"
                    >
                      {t.cancel}
                    </button>
                  </form>
                )}
              </div>
            )}

            <p className="font-urdu text-base text-[#5C5449] dark:text-[#B8AF9E] text-right" dir="rtl">
              بچوں کے لیے عربی، اردو اور انگریزی آواز کے ساتھ رنگین تجویدی نورانی قاعدہ — انٹرنیٹ کے بغیر بھی۔
            </p>
          </div>

          <div className="mt-8 space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenLesson(resumeTarget.lesson.id, resumeTarget.tile.id)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-5 py-2.5 text-sm font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{t.continueLesson(resumeTarget.lesson.number)}</span>
                <ArrowRight className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenPdfBook}
                className="inline-flex items-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-transparent text-[#1C1A17] dark:text-[#F3EDE0] px-4 py-2.5 text-sm font-medium hover:bg-[#ECE4D3] dark:hover:bg-[#26231E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>{t.openQaidaBook}</span>
              </button>
              <PWAInstallButton compact />
            </div>
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              {t.savedSpot(
                profile.name,
                lang === 'ar'
                  ? resumeTarget.lesson.titleAr
                  : lang === 'ur'
                  ? resumeTarget.lesson.titleUr
                  : resumeTarget.lesson.titleEn
              )}{' '}
              ·{' '}
              <span className="font-quran text-sm text-[#1C1A17] dark:text-[#F3EDE0]" dir="rtl">
                {resumeTarget.tile.arabic}
              </span>{' '}
              ({lang === 'ur' ? resumeTarget.tile.urduName : resumeTarget.tile.englishName})
            </p>
          </div>
        </div>

        {/* Redesigned visual voice-learning sanctuary card */}
        <div className="lg:col-span-5 flex flex-col overflow-hidden rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17]">
          <div className="relative flex-1 min-h-[260px] overflow-hidden bg-[#EFE7D6] dark:bg-[#23201C]">
            <img
              src="/src/assets/images/arooj_voice_learning_hero_1798648158019.jpg"
              alt="Sunlit sanctuary arch window with an open Arabic Noorani Qaida book on a carved wooden rehal and rising golden voice waves"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#141210]/75 via-[#141210]/25 to-transparent" />
            <div className="absolute bottom-3.5 inset-x-5 flex items-end justify-between text-[#F5EFE2]">
              <p className="font-arabic text-2xl leading-none" dir="rtl">
                بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ
              </p>
              <span className="text-[11px] font-medium text-[#EFE7D6] whitespace-nowrap">
                {t.listenLive}
              </span>
            </div>
          </div>

          <div className="p-4 border-t border-[#DFD5C2] dark:border-[#322E27] flex flex-col gap-2.5">
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              {t.voicePreviewHint}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { code: 'ar', label: 'Arabic', text: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ' },
                  { code: 'ur', label: 'Urdu', text: 'عروج نورانی قاعدہ میں خوش آمدید' },
                  { code: 'en', label: 'English', text: 'Welcome to Arooj Noorani Qaida.' },
                ] as const
              ).map((sample) => (
                <button
                  key={sample.code}
                  type="button"
                  onClick={() => void handlePreviewVoice(sample.code, sample.text)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    previewLang === sample.code
                      ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{sample.label}</span>
                </button>
              ))}
            </div>
            {previewStatus && (
              <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
                {previewStatus}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Full-width 4-metric strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#DFD5C2] dark:border-[#322E27] py-6">
        <div className="px-2">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{t.overallMastery}</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
            {overallPercent}%
          </p>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
            {t.itemsOf(masteredCount, TOTAL_QAIDA_TILES)}
          </p>
        </div>
        <div className="px-2">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{t.starsEarned}</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#9E7428] dark:text-[#D2AB5D] tabular-nums">
            {profile.stars}
          </p>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{t.starsHint}</p>
        </div>
        <div className="px-2">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{t.todaysGoal}</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1F6B54] dark:text-[#57B593] tabular-nums">
            {todayStats.itemsPracticed}/{parental.dailyGoalItems}
          </p>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            {todayStats.itemsPracticed >= parental.dailyGoalItems ? t.goalReached : t.itemsToday}
          </p>
        </div>
        <div className="px-2">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{t.currentStreak}</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
            {t.dayLabel(profile.streakDays)}
          </p>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{t.streakHint}</p>
        </div>
      </section>

      {/* Standalone Full Quran Audio & Read — directly accessible from Home */}
      <section className="rounded-2xl border border-[#9E7428]/40 dark:border-[#D2AB5D]/40 bg-gradient-to-br from-[#FBF8F1] to-[#ECE4D3]/70 dark:from-[#1C1A17] dark:to-[#26231E] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-[#1F6B54]/15 text-[#1F6B54] dark:text-[#57B593] flex items-center justify-center shrink-0">
            <Headphones className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className={`${headingFontClass} text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]`}>
              Full Quran Audio &amp; Read
            </h2>
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] max-w-2xl">
              Read and listen to all 114 Surahs with 6 Qari voices, spoken translations, 40+ languages, and word-by-word offline recitation.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenQuran}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] cursor-pointer"
        >
          <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open Full Quran</span>
        </button>
      </section>

      {/* Advance Level auto-unlock milestone banner */}
      {onOpenAdvance && (
        <section className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                advanceStatus.isUnlocked
                  ? 'bg-[#1F6B54]/15 text-[#1F6B54] dark:text-[#57B593]'
                  : 'bg-[#ECE4D3] dark:bg-[#26231E] text-[#9E7428] dark:text-[#D2AB5D]'
              }`}
            >
              {advanceStatus.isUnlocked ? (
                <Award className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Lock className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`${headingFontClass} text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]`}>
                  {advanceStatus.isUnlocked ? t.advanceTitleUnlocked : t.advanceTitleLocked}
                </h2>
                <span className="text-xs font-medium text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                  {advanceStatus.isUnlocked
                    ? advanceStatus.isEarlyUnlocked && !advanceStatus.isQaidaComplete
                      ? t.advanceBadgeEarly
                      : t.advanceBadgeDone
                    : t.advanceBadgePct(advanceStatus.progressPct)}
                </span>
              </div>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] max-w-2xl">
                {advanceStatus.isUnlocked
                  ? t.advanceDescUnlocked
                  : t.advanceDescLocked(advanceStatus.completedLessons, advanceStatus.totalLessons)}
              </p>
              {!advanceStatus.isUnlocked && (
                <div className="h-1.5 max-w-sm rounded-full bg-[#ECE4D3] dark:bg-[#2A2620] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#9E7428] dark:bg-[#D2AB5D] transition-all"
                    style={{ width: `${advanceStatus.progressPct}%` }}
                  />
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdvance}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              advanceStatus.isUnlocked
                ? 'bg-[#1F6B54] text-white hover:bg-[#195946]'
                : 'border border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
            }`}
          >
            <span>{advanceStatus.isUnlocked ? t.openAdvance : t.previewUnlock}</span>
            <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </section>
      )}

      {/* Data Backup & Reset with Export / Import JSON + icons */}
      <section className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#ECE4D3] dark:bg-[#26231E] text-[#9E7428] dark:text-[#D2AB5D] flex items-center justify-center shrink-0">
            <Database className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 className={`${headingFontClass} text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]`}>
              Data Backup &amp; Reset ({profile.name})
            </h2>
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Export progress JSON to transfer between tablets or restore anytime.
            </p>
          </div>
        </div>
        <BackupActions compact onReloadFromBackup={onReloadFromBackup} />
      </section>

      {/* Curriculum section */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className={`${headingFontClass} text-2xl sm:text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]`}>
              {t.curriculumTitle}
            </h2>
            <p className="mt-1 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
              {t.curriculumSubtitle}
            </p>
          </div>

          {/* Interactive segmented filter tabs */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#ECE4D3] dark:bg-[#26231E] overflow-x-auto max-w-full">
            {(
              [
                { id: 'all', label: t.filters.all },
                { id: 'foundations', label: t.filters.foundations },
                { id: 'vowels', label: t.filters.vowels },
                { id: 'joining', label: t.filters.joining },
                { id: 'rules', label: t.filters.rules },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0] shadow-xs'
                    : 'text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredLessons.map((lesson) => {
            const isLocked = parental.lockedLessonIds.includes(lesson.id);
            const lessonMastered = lesson.tiles.filter((t) => profile.tileProgress[t.id]?.mastered).length;
            const pct = Math.round((lessonMastered / Math.max(1, lesson.tiles.length)) * 100);
            const localizedTitle =
              lang === 'ar'
                ? lesson.titleAr
                : lang === 'ur'
                ? lesson.titleUr
                : lesson.titleEn;
            const localizedSummary =
              lang === 'ar'
                ? lesson.instructionAr
                : lang === 'ur'
                ? lesson.summaryUr
                : lesson.summaryEn;

            return (
              <button
                key={lesson.id}
                type="button"
                disabled={isLocked}
                onClick={() => onOpenLesson(lesson.id)}
                className={`group ${isRtl ? 'text-right' : 'text-left'} rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 transition-colors flex flex-col justify-between min-h-[210px] ${
                  isLocked
                    ? 'opacity-60 cursor-not-allowed'
                    : 'hover:border-[#9E7428] dark:hover:border-[#D2AB5D] cursor-pointer'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                    <span>
                      {t.lessonLabel(lesson.number)} · {lesson.pdfPage}
                    </span>
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 text-[#9E7428] dark:text-[#D2AB5D]">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.locked}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="tabular-nums">{t.itemsCount(lesson.tiles.length)}</span>
                      </span>
                    )}
                  </div>

                  <p className="mt-3 font-arabic text-2xl text-[#1C1A17] dark:text-[#F3EDE0] text-right" dir="rtl">
                    {lesson.titleAr.replace(/^تختی نمبر [۰-۹]+:\s*/, '')}
                  </p>
                  <h3 className={`mt-1 ${headingFontClass} text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0] group-hover:text-[#9E7428] dark:group-hover:text-[#D2AB5D] transition-colors`}>
                    {localizedTitle}
                  </h3>
                  <p className="mt-1.5 text-sm text-[#5C5449] dark:text-[#B8AF9E] line-clamp-2">
                    {localizedSummary}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#ECE4D3] dark:border-[#2A2620]">
                  <div className="flex items-center justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E] mb-2">
                    <span>{pct === 100 ? t.completed : t.progress}</span>
                    <span className="tabular-nums font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
                      {lessonMastered}/{lesson.tiles.length} · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#ECE4D3] dark:bg-[#2A2620] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct === 100 ? 'bg-[#1F6B54] dark:bg-[#57B593]' : 'bg-[#9E7428] dark:bg-[#D2AB5D]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
