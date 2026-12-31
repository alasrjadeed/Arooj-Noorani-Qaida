import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  BookOpenText,
  Globe,
  Headphones,
  Lock,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  Volume2,
} from 'lucide-react';
import { QAIDA_LESSONS, TOTAL_QAIDA_TILES } from '../data/qaidaLessons';
import {
  APP_LANGUAGE_OPTIONS,
  UI_COPY,
  getUiFontClass,
  isRtlLanguage,
} from '../data/uiTranslations';
import type { AppView, ChildProfile, LanguageCode, ParentalSettings } from '../types';
import { getAdvanceUnlockStatus } from '../utils/advanceUnlock';
import { AVATAR_COLORS, getResumeTarget } from '../utils/storage';
import { speakQariById, stopSpeaking } from '../utils/voiceEngine';
import { BrandLogo } from './BrandLogo';

interface BookCoverHomeViewProps {
  profile: ChildProfile;
  profiles: ChildProfile[];
  parental: ParentalSettings;
  isOnline: boolean;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onToggleTheme: () => void;
  onSelectProfile: (id: string) => void;
  onNavigate: (view: AppView) => void;
  onEnterLessons: () => void;
  onContinueResume: (lessonId: number, tileId?: string) => void;
  onOpenPdfBook: () => void;
  onOpenAdvance: () => void;
}

/**
 * Full-screen Welcome Home page mirroring Page 0 of the Arooj Noorani Qaida Book.
 * Supports Light (Illuminated Parchment) & Dark (Midnight Sanctuary) themes and
 * instant English / Arabic / Urdu UI translation synced with parental settings.
 */
export const BookCoverHomeView: React.FC<BookCoverHomeViewProps> = ({
  profile,
  profiles,
  parental,
  isOnline,
  language,
  onChangeLanguage,
  onToggleTheme,
  onSelectProfile,
  onNavigate,
  onEnterLessons,
  onContinueResume,
  onOpenPdfBook,
  onOpenAdvance,
}) => {
  const [playingBismillah, setPlayingBismillah] = useState(false);
  const mountedRef = useRef(true);

  const copy = UI_COPY[language];
  const isRtl = isRtlLanguage(language);
  const uiFontClass = getUiFontClass(language);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopSpeaking();
    };
  }, []);

  const resumeTarget = useMemo(
    () => getResumeTarget(profile, parental.lockedLessonIds),
    [profile, parental.lockedLessonIds]
  );

  const masteredCount = useMemo(
    () => Object.values(profile.tileProgress).filter((t) => t.mastered).length,
    [profile.tileProgress]
  );

  const progressPct = Math.round((masteredCount / Math.max(1, TOTAL_QAIDA_TILES)) * 100);

  const advanceStatus = useMemo(
    () => getAdvanceUnlockStatus(profile, parental),
    [profile, parental]
  );

  const handlePlayBismillah = async () => {
    if (playingBismillah) {
      stopSpeaking();
      setPlayingBismillah(false);
      return;
    }
    setPlayingBismillah(true);
    await speakQariById('bismillah', parental.reciter, parental.speechRate, {
      offlineOnly: parental.offlineOnlyAudio,
      onEnd: () => {
        if (mountedRef.current) setPlayingBismillah(false);
      },
    });
    if (mountedRef.current) setPlayingBismillah(false);
  };

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full bg-[#EFE7D6] text-[#1C1A17] dark:bg-[#141210] dark:text-[#F5EFE2] flex items-center justify-center p-3 sm:p-6 md:p-8 transition-colors ${uiFontClass}`}
    >
      <div className="relative w-full max-w-4xl min-h-[calc(100vh-1.5rem)] sm:min-h-[680px] rounded-2xl border-2 border-[#9E7428] dark:border-[#B68B3A] bg-[#FBF8F1] text-[#1C1A17] dark:bg-[#1C1A17] dark:text-[#F5EFE2] px-5 py-8 sm:px-14 sm:py-11 flex flex-col items-center justify-between text-center overflow-hidden shadow-2xl transition-colors">
        {/* Double sanctuary inner hairline frame matching PdfBookModal cover */}
        <div className="pointer-events-none absolute inset-3 sm:inset-4 rounded-xl border border-[#9E7428]/35 dark:border-[#C99D4A]/45" />
        <div className="pointer-events-none absolute inset-5 sm:inset-6 rounded-lg border border-[#9E7428]/15 dark:border-[#C99D4A]/20" />

        {/* Subtle geometric gold corner flourishes */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-4 left-4 h-3 w-3 border-t-2 border-l-2 border-[#9E7428] dark:border-[#D2AB5D]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-4 right-4 h-3 w-3 border-t-2 border-r-2 border-[#9E7428] dark:border-[#D2AB5D]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-4 h-3 w-3 border-b-2 border-l-2 border-[#9E7428] dark:border-[#D2AB5D]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 right-4 h-3 w-3 border-b-2 border-r-2 border-[#9E7428] dark:border-[#D2AB5D]"
        />

        {/* Top Navigation Bar + Language (EN / العربية / اردو) & Light/Dark Controls */}
        <div className="relative z-10 w-full flex flex-col gap-3 pb-4 border-b border-[#9E7428]/25 dark:border-[#C99D4A]/25">
          {/* Language Switcher & Light/Dark Theme Toggle */}
          <div className="w-full flex flex-wrap items-center justify-center sm:justify-between gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-lg border border-[#DFD5C2] dark:border-[#C99D4A]/30 bg-[#F5EFE2] dark:bg-[#26231E]/80 p-1"
              role="group"
              aria-label={copy.cover.languageLabel}
            >
              <Globe
                className="h-3.5 w-3.5 text-[#9E7428] dark:text-[#D2AB5D] mx-1 shrink-0"
                aria-hidden="true"
              />
              {APP_LANGUAGE_OPTIONS.map((opt) => {
                const active = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLanguage(opt.code)}
                    aria-pressed={active}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      opt.code === 'ar'
                        ? 'font-arabic leading-tight'
                        : opt.code === 'ur'
                        ? 'font-urdu leading-tight'
                        : ''
                    } ${
                      active
                        ? 'bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#D2AB5D] dark:text-[#1C1A17] shadow-xs'
                        : 'text-[#5C5449] dark:text-[#CFC5B1] hover:text-[#1C1A17] dark:hover:text-[#F5EFE2]'
                    }`}
                  >
                    {opt.nativeLabel}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`${copy.cover.switchToLight} / ${copy.cover.switchToDark}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#C99D4A]/30 bg-[#F5EFE2] dark:bg-[#26231E]/80 px-3 py-1.5 text-xs font-medium text-[#1C1A17] dark:text-[#E4DAC6] hover:border-[#9E7428] dark:hover:border-[#D2AB5D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sun className="h-3.5 w-3.5 text-[#D2AB5D] hidden dark:block" aria-hidden="true" />
              <Moon className="h-3.5 w-3.5 text-[#9E7428] block dark:hidden" aria-hidden="true" />
              <span className="hidden dark:inline">{copy.cover.lightMode}</span>
              <span className="inline dark:hidden">{copy.cover.darkMode}</span>
            </button>
          </div>

          <nav
            aria-label={copy.cover.homeNavLabel}
            className="w-full flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
          >
            {(
              [
                { id: 'home', label: copy.nav.home, Icon: BookOpen, locked: false },
                { id: 'quran', label: copy.nav.quran, Icon: Headphones, locked: false },
                { id: 'surahs', label: copy.nav.surahs, Icon: BookOpenText, locked: false },
                {
                  id: 'advance',
                  label: copy.nav.advance,
                  Icon: Award,
                  locked: !advanceStatus.isUnlocked,
                },
                { id: 'progress', label: copy.nav.progress, Icon: BarChart3, locked: false },
                { id: 'parents', label: copy.nav.parents, Icon: ShieldCheck, locked: false },
                { id: 'settings', label: copy.nav.settings, Icon: Settings, locked: false },
              ] as const
            ).map(({ id, label, Icon, locked }) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#C99D4A]/30 bg-[#F5EFE2]/80 dark:bg-[#26231E]/60 px-3 py-1.5 text-xs font-medium text-[#3B352C] dark:text-[#E4DAC6] hover:border-[#9E7428] dark:hover:border-[#D2AB5D] hover:bg-[#ECE4D3] dark:hover:bg-[#2F2A22] hover:text-[#1C1A17] dark:hover:text-[#F5EFE2] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Icon className="h-3.5 w-3.5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                <span>{label}</span>
                {locked && (
                  <Lock className="h-3 w-3 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Top header of the book cover */}
        <div className="relative z-10 w-full flex flex-col items-center gap-2 pt-5">
          <p
            className={`text-[11px] sm:text-xs text-[#9E7428] dark:text-[#D2AB5D] ${
              isRtl ? 'tracking-normal text-sm' : 'tracking-[0.22em] uppercase'
            }`}
          >
            {copy.cover.editionLine(isOnline)}
          </p>
          <p
            className="font-arabic text-2xl sm:text-3xl text-[#1C1A17] dark:text-[#E4DAC6] leading-relaxed"
            dir="rtl"
          >
            بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ
          </p>
          <button
            type="button"
            onClick={() => void handlePlayBismillah()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#9E7428]/40 dark:border-[#C99D4A]/40 bg-[#F5EFE2] dark:bg-[#26231E]/80 px-3.5 py-1 text-[11px] font-medium text-[#1C1A17] dark:text-[#E4DAC6] hover:border-[#9E7428] dark:hover:border-[#D2AB5D] transition-colors cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
            <span>
              {playingBismillah ? copy.cover.playingBismillah : copy.cover.listenBismillah}
            </span>
          </button>
        </div>

        {/* Centerpiece emblem & title matching Arooj Noorani Qaida Book cover */}
        <div className="relative z-10 flex flex-col items-center gap-5 sm:gap-6 my-7 max-w-xl">
          <BrandLogo size={132} variant="auto" />

          <div className="space-y-2.5">
            <h1
              className="font-quran text-4xl sm:text-6xl text-[#1C1A17] dark:text-[#F5EFE2] leading-snug"
              dir="rtl"
            >
              عُرُوْج نُوْرَانِی قَاعِدَہ
            </h1>
            {language === 'en' && (
              <p className="font-display text-2xl sm:text-4xl font-semibold text-[#9E7428] dark:text-[#D2AB5D] tracking-tight">
                {copy.cover.englishTitle}
              </p>
            )}
            <p
              className={`text-sm sm:text-base text-[#5C5449] dark:text-[#CFC5B1] max-w-md mx-auto ${
                language === 'ur' ? 'leading-[2.15]' : 'leading-relaxed'
              }`}
            >
              {copy.cover.subtitle}
            </p>
          </div>

          {/* Multi-child quick switcher when siblings exist */}
          {profiles.length > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {profiles.map((p) => {
                const active = p.id === profile.id;
                const color = p.avatarColor ?? AVATAR_COLORS[0];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectProfile(p.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border pl-1 pr-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3] dark:bg-[#2D2820] text-[#1C1A17] dark:text-[#F5EFE2]'
                        : 'border-[#DFD5C2] dark:border-[#C99D4A]/30 text-[#5C5449] dark:text-[#CFC5B1] hover:border-[#9E7428] dark:hover:border-[#D2AB5D]/70'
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
            </div>
          )}

          {/* Primary Cover Actions leading straight to the existing Lessons page */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onEnterLessons}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1C1A17] text-[#F5EFE2] hover:bg-[#332E27] dark:bg-[#D2AB5D] dark:text-[#1C1A17] dark:hover:bg-[#DFBD74] px-7 py-3 text-sm sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-md"
            >
              <span>{copy.cover.openLessons}</span>
              <ArrowRight
                className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => onContinueResume(resumeTarget.lesson.id, resumeTarget.tile.id)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#9E7428]/55 dark:border-[#C99D4A]/55 bg-transparent text-[#1C1A17] dark:text-[#F5EFE2] px-5 py-3 text-sm font-medium hover:bg-[#ECE4D3] dark:hover:bg-[#26231E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{copy.cover.continueLesson(resumeTarget.lesson.number)}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 pt-1 text-xs text-[#5C5449] dark:text-[#CFC5B1]">
            <button
              type="button"
              onClick={onOpenPdfBook}
              className="inline-flex items-center gap-1.5 hover:text-[#9E7428] dark:hover:text-[#D2AB5D] transition-colors cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.cover.previewBook}</span>
            </button>
            {advanceStatus.isUnlocked && (
              <button
                type="button"
                onClick={onOpenAdvance}
                className="inline-flex items-center gap-1.5 text-[#1F6B54] dark:text-[#57B593] hover:opacity-80 transition-opacity cursor-pointer"
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.cover.advanceUnlocked}</span>
              </button>
            )}
          </div>
        </div>

        {/* Footer plate mirroring the book cover bottom hairline */}
        <div className="relative z-10 w-full max-w-md border-t border-[#9E7428]/35 dark:border-[#C99D4A]/35 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5C5449] dark:text-[#CFC5B1]">
          <span>
            {copy.cover.preparedFor}{' '}
            <strong className="text-[#1C1A17] dark:text-[#F5EFE2]">{profile.name}</strong>
          </span>
          <span className="tabular-nums">
            {copy.cover.lessonsProgress(QAIDA_LESSONS.length, progressPct)}
          </span>
        </div>
      </div>
    </div>
  );
};
