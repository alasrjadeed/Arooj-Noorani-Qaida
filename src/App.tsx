import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  BookOpenText,
  Headphones,
  Home,
  Lock,
  Monitor,
  Moon,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Tablet,
  Tv,
  WifiOff,
} from 'lucide-react';
import { AdvanceLevelView } from './components/AdvanceLevelView';
import { BookCoverHomeView } from './components/BookCoverHomeView';
import { BrandLogo } from './components/BrandLogo';
import { FullQuranView } from './components/FullQuranView';
import { HomeView } from './components/HomeView';
import { LessonView } from './components/LessonView';
import { ParentalControlsView } from './components/ParentalControlsView';
import { PdfBookModal } from './components/PdfBookModal';
import { ProgressView } from './components/ProgressView';
import { SettingsView } from './components/SettingsView';
import { SurahReaderView } from './components/SurahReaderView';
import { QAIDA_LESSONS } from './data/qaidaLessons';
import {
  APP_LANGUAGE_OPTIONS,
  UI_COPY,
  getUiFontClass,
} from './data/uiTranslations';
import { getUrlEditionOverride, useDeviceEdition } from './hooks/useDeviceEdition';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTvDpadNav } from './hooks/useTvDpadNav';
import { getAdvanceUnlockStatus } from './utils/advanceUnlock';
import { applyFontsToDOM } from './utils/fonts';
import type {
  AppView,
  ChildProfile,
  DisplaySettings,
  LanguageCode,
  ParentalSettings,
  ThemePreference,
} from './types';
import {
  applyThemeToDOM,
  createDefaultProfile,
  getTodayKey,
  loadActiveProfileId,
  loadDisplaySettings,
  loadParentalSettings,
  loadProfiles,
  loadThemePreference,
  saveActiveProfileId,
  saveDisplaySettings,
  saveParentalSettings,
  saveProfiles,
  saveThemePreference,
  updateStreak,
} from './utils/storage';

export default function App() {
  const isOnline = useOnlineStatus();

  const [initialProfiles] = useState<ChildProfile[]>(() => loadProfiles());
  const [profiles, setProfiles] = useState<ChildProfile[]>(initialProfiles);
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    loadActiveProfileId(initialProfiles)
  );
  const [parental, setParental] = useState<ParentalSettings>(() => loadParentalSettings());
  const [display, setDisplay] = useState<DisplaySettings>(() => {
    const base = loadDisplaySettings();
    const urlEd = getUrlEditionOverride();
    return urlEd ? { ...base, deviceEdition: urlEd } : base;
  });
  const [theme, setTheme] = useState<ThemePreference>(() => loadThemePreference());
  const activeEdition = useDeviceEdition(display.deviceEdition ?? 'auto');
  useTvDpadNav(activeEdition === 'tv');

  const [view, setViewState] = useState<AppView>('cover');
  const [viewHistory, setViewHistory] = useState<AppView[]>([]);

  const goToView = (next: AppView) => {
    if (next === view) return;
    setViewHistory((history) => [...history.slice(-19), view]);
    setViewState(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    try {
      window.history.pushState({ aroojView: next }, '');
    } catch {
      // ignore in sandboxed webviews
    }
  };

  const goBack = () => {
    const prev = viewHistory[viewHistory.length - 1];
    setViewHistory((history) => history.slice(0, -1));
    setViewState(prev ?? 'cover');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Android hardware / browser Back follows the in-app view history
  useEffect(() => {
    const onPopState = () => goBack();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [viewHistory]);
  const [activeLessonId, setActiveLessonId] = useState<number>(1);
  const [resumeTileId, setResumeTileId] = useState<string | undefined>(undefined);
  const [showPdf, setShowPdf] = useState(false);
  const [timeLimitReached, setTimeLimitReached] = useState(false);

  // Sync theme to document root & follow system changes
  useEffect(() => {
    applyThemeToDOM(theme);
    saveThemePreference(theme);
    if (theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyThemeToDOM('system');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme]);

  // Persist profiles & settings automatically offline
  useEffect(() => {
    saveProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    saveActiveProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    saveParentalSettings(parental);
    document.documentElement.lang = parental.defaultLanguage;
  }, [parental]);

  useEffect(() => {
    saveDisplaySettings(display);
    applyFontsToDOM(display);
  }, [display]);

  // Track daily practice minutes for parental screen-time reminder
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const today = getTodayKey();
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id !== activeProfileId) return p;
          const prevDay = p.dailyActivity[today] ?? {
            date: today,
            minutes: 0,
            itemsPracticed: 0,
            starsEarned: 0,
          };
          const nextMinutes = prevDay.minutes + 1;
          if (
            parental.dailyTimeLimitMinutes > 0 &&
            nextMinutes >= parental.dailyTimeLimitMinutes
          ) {
            setTimeLimitReached(true);
          }
          return {
            ...p,
            dailyActivity: {
              ...p.dailyActivity,
              [today]: { ...prevDay, minutes: nextMinutes },
            },
          };
        })
      );
    }, 60_000);
    return () => window.clearInterval(id);
  }, [activeProfileId, parental.dailyTimeLimitMinutes]);

  const activeProfile = useMemo(() => {
    return profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
  }, [profiles, activeProfileId]);

  const activeLesson = useMemo(() => {
    return QAIDA_LESSONS.find((l) => l.id === activeLessonId) ?? QAIDA_LESSONS[0];
  }, [activeLessonId]);

  const handleOpenLesson = (lessonId: number, tileId?: string) => {
    if (parental.lockedLessonIds.includes(lessonId)) return;
    setActiveLessonId(lessonId);
    setResumeTileId(tileId);
    goToView('lesson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const advanceStatus = useMemo(
    () => getAdvanceUnlockStatus(activeProfile, parental),
    [activeProfile, parental]
  );

  const handleUpdateResumePoint = (lessonId: number, tileId: string) => {
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== activeProfileId) return p;
        if (p.lastLessonId === lessonId && p.lastTileId === tileId) return p;
        return { ...p, lastLessonId: lessonId, lastTileId: tileId };
      })
    );
  };

  const handleUpdateAdvanceBookmark = (surahNumber: number, ayahNumber: number) => {
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== activeProfileId) return p;
        if (p.lastAdvanceSurah === surahNumber && p.lastAdvanceAyah === ayahNumber) return p;
        return { ...p, lastAdvanceSurah: surahNumber, lastAdvanceAyah: ayahNumber };
      })
    );
  };

  const handleToggleHifzStatus = (
    surahNumber: number,
    status: 'none' | 'learning' | 'memorized'
  ) => {
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== activeProfileId) return p;
        const nextMap: Record<number, 'learning' | 'memorized'> = {
          ...(p.hifzProgress ?? {}),
        };
        if (status === 'none') {
          delete nextMap[surahNumber];
        } else {
          nextMap[surahNumber] = status;
        }
        return { ...p, hifzProgress: nextMap };
      })
    );
  };

  const handleRecordPractice = (
    tileId: string,
    payload: {
      mastered?: boolean;
      voiceAttempt?: boolean;
      voiceCorrect?: boolean;
      quizAttempt?: boolean;
      quizCorrect?: boolean;
      starsEarned?: number;
    }
  ) => {
    const today = getTodayKey();
    setProfiles((prev) =>
      prev.map((p) => {
        if (p.id !== activeProfileId) return p;
        const withStreak = updateStreak(p);
        const existing = withStreak.tileProgress[tileId] ?? {
          practicedCount: 0,
          mastered: false,
          voiceCorrect: 0,
          voiceAttempts: 0,
          quizCorrect: 0,
          quizAttempts: 0,
          lastPracticed: 0,
        };
        const updatedTile = {
          practicedCount: existing.practicedCount + 1,
          mastered: existing.mastered || Boolean(payload.mastered),
          voiceCorrect: existing.voiceCorrect + (payload.voiceCorrect ? 1 : 0),
          voiceAttempts: existing.voiceAttempts + (payload.voiceAttempt ? 1 : 0),
          quizCorrect: existing.quizCorrect + (payload.quizCorrect ? 1 : 0),
          quizAttempts: existing.quizAttempts + (payload.quizAttempt ? 1 : 0),
          lastPracticed: Date.now(),
        };

        const starsGain = payload.starsEarned ?? 0;
        const prevDay = withStreak.dailyActivity[today] ?? {
          date: today,
          minutes: 0,
          itemsPracticed: 0,
          starsEarned: 0,
        };

        return {
          ...withStreak,
          stars: withStreak.stars + starsGain,
          tileProgress: {
            ...withStreak.tileProgress,
            [tileId]: updatedTile,
          },
          dailyActivity: {
            ...withStreak.dailyActivity,
            [today]: {
              ...prevDay,
              itemsPracticed: prevDay.itemsPracticed + 1,
              starsEarned: prevDay.starsEarned + starsGain,
            },
          },
        };
      })
    );
  };

  const handleAddProfile = (name: string, age: number, avatarColor?: string) => {
    const created = createDefaultProfile(name, age, avatarColor);
    setProfiles((prev) => [...prev, created]);
    setActiveProfileId(created.id);
  };

  const handleUpdateProfile = (
    id: string,
    patch: Partial<Pick<ChildProfile, 'name' | 'age' | 'avatarColor'>>
  ) => {
    setProfiles((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const handleDeleteProfile = (id: string) => {
    setProfiles((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((p) => p.id !== id);
      if (id === activeProfileId) {
        setActiveProfileId(next[0].id);
      }
      return next;
    });
  };

  const handleResetProfileProgress = () => {
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              stars: 0,
              streakDays: 0,
              lastActiveDate: '',
              lastLessonId: 1,
              lastTileId: undefined,
              lastAdvanceSurah: undefined,
              lastAdvanceAyah: undefined,
              hifzProgress: {},
              tileProgress: {},
              dailyActivity: {},
            }
          : p
      )
    );
  };

  const handleReloadFromBackup = () => {
    const reloaded = loadProfiles();
    setProfiles(reloaded);
    setActiveProfileId(loadActiveProfileId(reloaded));
    setParental(loadParentalSettings());
    setDisplay(loadDisplaySettings());
  };

  const toggleQuickTheme = () => {
    const currentlyDark = document.documentElement.classList.contains('dark');
    setTheme(currentlyDark ? 'light' : 'dark');
  };

  const handleChangeLanguage = (lang: LanguageCode) => {
    setParental((prev) => (prev.defaultLanguage === lang ? prev : { ...prev, defaultLanguage: lang }));
  };

  const appLang = parental.defaultLanguage;
  const copy = UI_COPY[appLang];
  const uiFontClass = getUiFontClass(appLang);

  const cycleLanguageButton = (compact = false) => (
    <div
      className="inline-flex items-center rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-0.5 shrink-0"
      role="group"
      aria-label={copy.nav.language}
    >
      {APP_LANGUAGE_OPTIONS.map((opt) => {
        const active = appLang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => handleChangeLanguage(opt.code)}
            aria-pressed={active}
            title={opt.nativeLabel}
            className={`rounded-md ${compact ? 'px-1.5 py-1 text-[10px]' : 'px-2 py-1 text-[11px]'} font-medium cursor-pointer transition-colors whitespace-nowrap ${
              active
                ? 'bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#D2AB5D] dark:text-[#1C1A17]'
                : 'text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0]'
            }`}
          >
            {opt.shortLabel}
          </button>
        );
      })}
    </div>
  );

  const navItems: {
    id: AppView;
    label: string;
    locked?: boolean;
    Icon: typeof BookOpen;
  }[] = [
    { id: 'home', label: copy.nav.home, Icon: BookOpen },
    { id: 'quran', label: copy.nav.quran, Icon: Headphones },
    { id: 'surahs', label: copy.nav.surahs, Icon: BookOpenText },
    { id: 'advance', label: copy.nav.advance, locked: !advanceStatus.isUnlocked, Icon: Award },
    { id: 'progress', label: copy.nav.progress, Icon: BarChart3 },
    { id: 'parents', label: copy.nav.parents, Icon: ShieldCheck },
    { id: 'settings', label: copy.nav.settings, Icon: Settings },
  ];

  // Persistent Back + Home controls visible on every page in every edition
  const backHomeControls = view === 'cover' ? null : (
    <div className="flex items-center gap-1.5 shrink-0" role="group" aria-label="Back and Home">
      <button
        type="button"
        onClick={goBack}
        aria-label="Back"
        title="Back"
        className="inline-flex items-center gap-1 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-2.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Back</span>
      </button>
      <button
        type="button"
        onClick={() => goToView('cover')}
        aria-label="Home"
        title="Home"
        className="inline-flex items-center gap-1 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-2.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] cursor-pointer"
      >
        <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Home</span>
      </button>
    </div>
  );

  const mainContent = (
    <>
      {timeLimitReached && (
        <div className="mb-6 rounded-xl border border-[#9E7428]/50 bg-[#ECE4D3] dark:bg-[#26231E] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#1C1A17] dark:text-[#F3EDE0]">
            {copy.nav.timeLimitMsg(activeProfile.name, parental.dailyTimeLimitMinutes)}
          </p>
          <button
            type="button"
            onClick={() => setTimeLimitReached(false)}
            className="rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-3.5 py-1.5 text-xs font-medium cursor-pointer self-start sm:self-auto whitespace-nowrap"
          >
            {copy.nav.dismiss}
          </button>
        </div>
      )}

      {view === 'home' && (
        <HomeView
          profile={activeProfile}
          profiles={profiles}
          parental={parental}
          isOnline={isOnline}
          onSelectProfile={setActiveProfileId}
          onAddProfile={handleAddProfile}
          onOpenLesson={handleOpenLesson}
          onOpenPdfBook={() => setShowPdf(true)}
          onOpenAdvance={() => {
            goToView('advance');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenQuran={() => {
            goToView('quran');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onReloadFromBackup={handleReloadFromBackup}
        />
      )}

      {view === 'lesson' && (
        <LessonView
          lesson={activeLesson}
          profile={activeProfile}
          parental={parental}
          display={display}
          initialTileId={resumeTileId}
          onBack={() => goToView('home')}
          onNavigateLesson={(id) => handleOpenLesson(id)}
          onUpdateResumePoint={handleUpdateResumePoint}
          onRecordPractice={handleRecordPractice}
        />
      )}

      {view === 'quran' && (
        <FullQuranView
          display={display}
          parental={parental}
          isOnline={isOnline}
          initialSurahNumber={activeProfile.lastAdvanceSurah ?? 1}
          initialAyahNumber={activeProfile.lastAdvanceAyah ?? 1}
          onUpdateDisplay={setDisplay}
          onUpdateAdvanceBookmark={handleUpdateAdvanceBookmark}
        />
      )}

      {view === 'surahs' && (
        <SurahReaderView
          display={display}
          parental={parental}
          isOnline={isOnline}
          onUpdateDisplay={setDisplay}
        />
      )}

      {view === 'advance' && (
        <AdvanceLevelView
          profile={activeProfile}
          parental={parental}
          display={display}
          isOnline={isOnline}
          onUpdateParental={setParental}
          onUpdateDisplay={setDisplay}
          onUpdateAdvanceBookmark={handleUpdateAdvanceBookmark}
          onToggleHifzStatus={handleToggleHifzStatus}
          onOpenLesson={handleOpenLesson}
          onOpenParents={() => goToView('parents')}
        />
      )}

      {view === 'progress' && (
        <ProgressView
          profiles={profiles}
          activeProfile={activeProfile}
          parental={parental}
          onSelectProfile={setActiveProfileId}
          onAddProfile={handleAddProfile}
          onUpdateProfile={handleUpdateProfile}
          onDeleteProfile={handleDeleteProfile}
          onOpenLesson={handleOpenLesson}
          onReloadFromBackup={handleReloadFromBackup}
        />
      )}

      {view === 'parents' && (
        <ParentalControlsView
          profile={activeProfile}
          parental={parental}
          onUpdateParental={setParental}
          onResetProfileProgress={handleResetProfileProgress}
          onReloadFromBackup={handleReloadFromBackup}
        />
      )}

      {view === 'settings' && (
        <SettingsView
          theme={theme}
          onChangeTheme={setTheme}
          display={display}
          onUpdateDisplay={setDisplay}
          parental={parental}
          onUpdateParental={setParental}
          isOnline={isOnline}
          onOpenPdfBook={() => setShowPdf(true)}
        />
      )}
    </>
  );

  const editionSwitcher = (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Device Edition">
      {(
        [
          { id: 'web', label: 'Web', Icon: Monitor },
          { id: 'phone', label: 'Phone', Icon: Smartphone },
          { id: 'tablet', label: 'Tablet', Icon: Tablet },
          { id: 'tv', label: 'TV', Icon: Tv },
        ] as const
      ).map(({ id, label, Icon }) => {
        const active = activeEdition === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setDisplay((prev) => ({ ...prev, deviceEdition: id }))}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              active
                ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0]'
            }`}
          >
            <Icon className="h-3 w-3" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className={`edition-${activeEdition} min-h-screen flex flex-col bg-[#F5EFE2] text-[#1C1A17] dark:bg-[#141210] dark:text-[#F3EDE0] transition-colors`}
    >
      {/* ==================== BOOK COVER HOME PAGE (Opens first, matches Arooj Noorani Qaida Book) ==================== */}
      {view === 'cover' ? (
        <div className={showPdf ? 'no-print' : ''}>
          <BookCoverHomeView
            profile={activeProfile}
            profiles={profiles}
            parental={parental}
            isOnline={isOnline}
            language={appLang}
            onChangeLanguage={handleChangeLanguage}
            onToggleTheme={toggleQuickTheme}
            onSelectProfile={setActiveProfileId}
            onNavigate={(target) => {
              goToView(target);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEnterLessons={() => {
              goToView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onContinueResume={handleOpenLesson}
            onOpenPdfBook={() => setShowPdf(true)}
            onOpenAdvance={() => {
              goToView('advance');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </div>
      ) : activeEdition === 'tablet' ? (
        <div className="flex flex-1 min-h-screen">
          <aside className={`no-print w-56 shrink-0 sticky top-0 h-screen border-r border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] flex flex-col justify-between p-4 ${uiFontClass}`}>
            <div className="space-y-6">
              {backHomeControls}
              <button
                type="button"
                onClick={() => goToView('cover')}
                className="flex items-center gap-2.5 text-left cursor-pointer"
              >
                <BrandLogo size={36} variant="auto" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold leading-tight text-[#1C1A17] dark:text-[#F3EDE0] truncate">
                    {copy.appShortName}
                  </p>
                  <p className="text-[10px] text-[#9E7428] dark:text-[#D2AB5D]">{copy.nav.tabletEdition}</p>
                </div>
              </button>

              <nav aria-label="Tablet Navigation" className="space-y-1.5">
                {navItems.map(({ id, label, locked, Icon }) => {
                  const active = view === id || (id === 'home' && view === 'lesson');
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => goToView(id)}
                      className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-3 text-sm font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                          : 'text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{label}</span>
                      </span>
                      {locked && <Lock className="h-3.5 w-3.5 text-[#D2AB5D]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#ECE4D3] dark:border-[#2A2620]">
              <div className="flex justify-center">{cycleLanguageButton()}</div>
              <button
                type="button"
                onClick={toggleQuickTheme}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] py-2 text-xs font-medium cursor-pointer"
              >
                <Sun className="h-3.5 w-3.5 hidden dark:block" aria-hidden="true" />
                <Moon className="h-3.5 w-3.5 block dark:hidden" aria-hidden="true" />
                <span>{copy.nav.switchTheme}</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplay((prev) => ({ ...prev, deviceEdition: 'web' }))}
                className="w-full text-[11px] text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
              >
                {copy.nav.backToWeb}
              </button>
            </div>
          </aside>

          <main className={`${showPdf ? 'no-print ' : ''}flex-1 max-w-5xl w-full mx-auto px-6 py-8 overflow-x-hidden`}>
            {mainContent}
          </main>
        </div>
      ) : activeEdition === 'phone' ? (
        /* ==================== EDITION 2: ANDROID PHONE (Compact Top + Fixed Bottom Bar) ==================== */
        <>
          <header className="no-print sticky top-0 z-40 border-b border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2]/95 dark:bg-[#141210]/95 backdrop-blur-sm">
            <div className="px-4 h-14 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => goToView('cover')}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BrandLogo size={30} variant="auto" />
                <div className="text-left">
                  <p className="font-display text-sm font-semibold leading-none text-[#1C1A17] dark:text-[#F3EDE0]">
                    {copy.appShortName}
                  </p>
                  <p className="text-[10px] text-[#9E7428] dark:text-[#D2AB5D] leading-tight">
                    {copy.nav.phoneEdition}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                {backHomeControls}
                {cycleLanguageButton(true)}
                <button
                  type="button"
                  onClick={() => goToView('parents')}
                  aria-label={copy.nav.parents}
                  className={`rounded-lg border px-2 py-2 cursor-pointer ${
                    view === 'parents'
                      ? 'border-[#9E7428] bg-[#ECE4D3] dark:bg-[#26231E]'
                      : 'border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17]'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={copy.nav.switchTheme}
                  className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-2 py-2 cursor-pointer"
                >
                  <Sun className="h-4 w-4 hidden dark:block" aria-hidden="true" />
                  <Moon className="h-4 w-4 block dark:hidden" aria-hidden="true" />
                </button>
              </div>
            </div>
          </header>

          <main className={`${showPdf ? 'no-print ' : ''}flex-1 w-full max-w-xl mx-auto px-4 py-6 pb-24`}>
            {mainContent}
          </main>

          <nav
            aria-label="Android Phone Bottom Navigation"
            className="no-print fixed bottom-0 inset-x-0 z-40 border-t border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1]/98 dark:bg-[#1C1A17]/98 backdrop-blur-md grid grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)]"
          >
            {navItems
              .filter((item) => item.id !== 'parents')
              .map(({ id, label, locked, Icon }) => {
                const active = view === id || (id === 'home' && view === 'lesson');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => goToView(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'text-[#9E7428] dark:text-[#D2AB5D]'
                        : 'text-[#5C5449] dark:text-[#B8AF9E]'
                    }`}
                  >
                    <span className="relative">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      {locked && (
                        <Lock
                          className="h-2.5 w-2.5 absolute -top-1 -right-2 text-[#9E7428] dark:text-[#D2AB5D]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="truncate max-w-full">{label}</span>
                  </button>
                );
              })}
          </nav>
        </>
      ) : activeEdition === 'tv' ? (
        /* ==================== EDITION 3: ANDROID TV (10-Foot Lean-Back + D-Pad Remote) ==================== */
        <>
          <header className="no-print sticky top-0 z-40 border-b border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1A1713] px-8 py-4">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-6">
              {backHomeControls}
              <button
                type="button"
                onClick={() => goToView('cover')}
                className="inline-flex items-center gap-3 cursor-pointer"
              >
                <BrandLogo size={46} variant="auto" />
                <div className="text-left">
                  <p className="font-display text-2xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0] leading-none">
                    {copy.appName}
                  </p>
                  <p className="text-xs text-[#9E7428] dark:text-[#D2AB5D] mt-1">
                    {copy.nav.tvHint}
                  </p>
                </div>
              </button>

              <nav aria-label="Android TV Navigation" className="flex flex-wrap items-center gap-2.5">
                {navItems.map(({ id, label, locked, Icon }) => {
                  const active = view === id || (id === 'home' && view === 'lesson');
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => goToView(id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-base font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                          : 'border-[#DFD5C2] dark:border-[#322E27] bg-transparent text-[#5C5449] dark:text-[#B8AF9E]'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span>{label}</span>
                      {locked && <Lock className="h-4 w-4 text-[#D2AB5D]" aria-hidden="true" />}
                    </button>
                  );
                })}
                {cycleLanguageButton()}
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={copy.nav.switchTheme}
                  className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] px-4 py-3 cursor-pointer"
                >
                  <Sun className="h-5 w-5 hidden dark:block" aria-hidden="true" />
                  <Moon className="h-5 w-5 block dark:hidden" aria-hidden="true" />
                </button>
              </nav>
            </div>
          </header>

          <main className={`${showPdf ? 'no-print ' : ''}flex-1 max-w-7xl w-full mx-auto px-8 py-10`}>
            {mainContent}
          </main>

          <footer className="no-print border-t border-[#DFD5C2] dark:border-[#322E27] py-5 px-8">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <span>{copy.nav.tvEdition}</span>
              {editionSwitcher}
            </div>
          </footer>
        </>
      ) : (
        /* ==================== EDITION 4: WEB DESKTOP (Editorial Sanctuary) ==================== */
        <>
          <header className={`no-print sticky top-0 z-40 border-b border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2]/95 dark:bg-[#141210]/95 backdrop-blur-sm ${uiFontClass}`}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-6">
              {backHomeControls}
              <button
                type="button"
                onClick={() => goToView('cover')}
                className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BrandLogo size={34} variant="auto" />
                <span className={`${appLang === 'en' ? 'font-display' : uiFontClass} text-base lg:text-lg font-semibold tracking-tight text-[#1C1A17] dark:text-[#F3EDE0]`}>
                  {copy.appName}
                </span>
              </button>

              <nav aria-label="Primary" className="hidden md:flex items-center gap-3.5 lg:gap-6 text-xs lg:text-sm font-medium">
                {navItems.map((item) => {
                  const active = view === item.id || (item.id === 'home' && view === 'lesson');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goToView(item.id)}
                      className={`inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
                        active
                          ? 'border-[#9E7428] dark:border-[#D2AB5D] text-[#1C1A17] dark:text-[#F3EDE0]'
                          : 'border-transparent text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0]'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.locked && (
                        <Lock className="h-3 w-3 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2 shrink-0">
                {cycleLanguageButton(true)}
                <button
                  type="button"
                  onClick={toggleQuickTheme}
                  aria-label={copy.nav.switchTheme}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-3 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:bg-[#ECE4D3] dark:hover:bg-[#26231E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sun className="h-3.5 w-3.5 hidden dark:block" aria-hidden="true" />
                  <Moon className="h-3.5 w-3.5 block dark:hidden" aria-hidden="true" />
                  <span className="hidden sm:inline">{copy.nav.theme}</span>
                </button>
              </div>
            </div>

            <nav
              aria-label="Mobile"
              className="md:hidden border-t border-[#ECE4D3] dark:border-[#26231E] px-2 flex items-center justify-start sm:justify-around overflow-x-auto"
            >
              {navItems.map((item) => {
                const active = view === item.id || (item.id === 'home' && view === 'lesson');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToView(item.id)}
                    className={`inline-flex items-center gap-1 py-2.5 px-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                      active
                        ? 'border-[#9E7428] dark:border-[#D2AB5D] text-[#1C1A17] dark:text-[#F3EDE0]'
                        : 'border-transparent text-[#5C5449] dark:text-[#B8AF9E]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.locked && (
                      <Lock className="h-2.5 w-2.5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </nav>
          </header>

          <main className={`${showPdf ? 'no-print ' : ''}flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10`}>
            {mainContent}
          </main>

          <footer className="no-print border-t border-[#DFD5C2] dark:border-[#322E27] py-6 px-4 sm:px-6">
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <div className="flex items-center gap-2">
                <BrandLogo size={20} variant="auto" />
                <span>{copy.nav.footerTagline}</span>
              </div>
              {editionSwitcher}
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowPdf(true)}
                  className="hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
                >
                  {copy.nav.qaidaBookPdf}
                </button>
                <button
                  type="button"
                  onClick={() => goToView('settings')}
                  className="hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
                >
                  {copy.nav.aboutIcons}
                </button>
              </div>
            </div>
          </footer>
        </>
      )}

      {/* Non-intrusive offline indicator banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg border border-[#9E7428]/50 bg-[#1C1A17] text-[#F5EFE2] px-3.5 py-2 text-xs font-medium shadow-md">
          <WifiOff className="h-3.5 w-3.5 text-[#D2AB5D]" aria-hidden="true" />
          <span>{copy.nav.offlineBanner}</span>
        </div>
      )}

      {/* Completely Redesigned Interactive & Printable Noorani Qaida Book */}
      <PdfBookModal
        open={showPdf}
        onClose={() => setShowPdf(false)}
        profile={activeProfile}
        parental={parental}
        display={display}
      />
    </div>
  );
}
