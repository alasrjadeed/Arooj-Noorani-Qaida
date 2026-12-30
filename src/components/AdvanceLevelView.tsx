import React, { useMemo, useState } from 'react';
import { ArrowRight, Award, BookOpen, CheckCircle2, Lock, Unlock } from 'lucide-react';
import { HIFZ_SURAH_NUMBERS, TAJWEED_MASTERY_RULES, WAQF_SIGNS } from '../data/advanceData';
import { DEFAULT_UR_EDITION } from '../data/islamicSettings';
import { SURAH_CATALOG } from '../data/surahCatalog';
import type { DisplaySettings, ParentalSettings, UrduTranslationId, ChildProfile } from '../types';
import { getAdvanceUnlockStatus } from '../utils/advanceUnlock';
import { getResumeTarget } from '../utils/storage';
import { QuranAudioPlayer } from './QuranAudioPlayer';

interface AdvanceLevelViewProps {
  profile: ChildProfile;
  parental: ParentalSettings;
  display: DisplaySettings;
  isOnline: boolean;
  onUpdateParental: (next: ParentalSettings) => void;
  onUpdateDisplay: (next: DisplaySettings) => void;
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
  onUpdateDisplay,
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
  const [jump, setJump] = useState(() => ({
    surah: profile.lastAdvanceSurah ?? 1,
    ayah: profile.lastAdvanceAyah ?? 1,
    nonce: 0,
  }));

  const hifzStats = useMemo(() => {
    const map = profile.hifzProgress ?? {};
    let memorized = 0;
    for (const num of HIFZ_SURAH_NUMBERS) {
      if (map[num] === 'memorized') memorized += 1;
    }
    return { memorized, total: HIFZ_SURAH_NUMBERS.length };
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
            Complete 114-Surah Qari &amp; spoken-translation audio, 40+ translations, Tajweed mastery, and Juz Amma Hifz tracking.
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

      {/* TAB 1: FULL QURAN AUDIO & TAJWEED PLAYER (MyDesk engine, Noorani theme) */}
      {tab === 'audio' && (
        <QuranAudioPlayer
          key={jump.nonce}
          initialSurahNumber={jump.surah}
          initialAyahNumber={jump.ayah}
          urduTranslation={display.urduTranslation ?? DEFAULT_UR_EDITION}
          offlineOnlyAudio={parental.offlineOnlyAudio}
          onUpdateUrduTranslation={(id: UrduTranslationId) =>
            onUpdateDisplay({ ...display, urduTranslation: id })
          }
          onUpdateAdvanceBookmark={onUpdateAdvanceBookmark}
        />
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
                      setJump({ surah: num, ayah: 1, nonce: Date.now() });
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
