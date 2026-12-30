import React, { useRef, useState } from 'react';
import { Download, Lock, RotateCcw, ShieldCheck, Unlock, Upload } from 'lucide-react';
import { QAIDA_LESSONS } from '../data/qaidaLessons';
import type { ChildProfile, LanguageCode, ParentalSettings } from '../types';
import { exportAllData, importAllData } from '../utils/storage';

interface ParentalControlsViewProps {
  profile: ChildProfile;
  parental: ParentalSettings;
  onUpdateParental: (next: ParentalSettings) => void;
  onResetProfileProgress: () => void;
  onReloadFromBackup: () => void;
}

export const ParentalControlsView: React.FC<ParentalControlsViewProps> = ({
  profile,
  parental,
  onUpdateParental,
  onResetProfileProgress,
  onReloadFromBackup,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState('');
  const [newPin, setNewPin] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinEntry === parental.pin) {
      setUnlocked(true);
      setPinError('');
      setPinEntry('');
    } else {
      setPinError('Incorrect PIN. Default PIN is 1234 if unchanged.');
    }
  };

  const handleSavePin = () => {
    if (!/^\d{4}$/.test(newPin)) {
      setStatusMsg('Please enter exactly 4 digits for the new PIN.');
      return;
    }
    onUpdateParental({ ...parental, pin: newPin });
    setNewPin('');
    setStatusMsg('Parent PIN updated and saved offline.');
  };

  const toggleLessonLock = (lessonId: number) => {
    const exists = parental.lockedLessonIds.includes(lessonId);
    const next = exists
      ? parental.lockedLessonIds.filter((id) => id !== lessonId)
      : [...parental.lockedLessonIds, lessonId];
    onUpdateParental({ ...parental, lockedLessonIds: next });
  };

  const handleExport = () => {
    const data = exportAllData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arooj-noorani-qaida-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup JSON downloaded to your device.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importAllData(String(reader.result ?? ''));
      if (res.ok) {
        onReloadFromBackup();
        setStatusMsg('Backup restored successfully.');
      } else {
        setStatusMsg(res.error ?? 'Failed to restore backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto py-12">
        <div className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-8 text-center space-y-5">
          <div className="mx-auto h-12 w-12 rounded-xl bg-[#ECE4D3] dark:bg-[#26231E] flex items-center justify-center text-[#9E7428] dark:text-[#D2AB5D]">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
              Parental Controls
            </h1>
            <p className="mt-1.5 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
              Enter your 4-digit parent PIN to manage daily goals, lesson access, voice permissions, and backups.
            </p>
          </div>
          <form onSubmit={handleUnlock} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value.replace(/\D/g, ''))}
              placeholder="••••"
              aria-label="4-digit Parent PIN"
              className="w-full text-center tracking-[0.6em] text-2xl font-semibold rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] py-3 text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums"
            />
            {pinError && <p className="text-xs text-[#8C2D53] dark:text-[#E885AA]">{pinError}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] py-2.5 text-sm font-medium cursor-pointer"
            >
              Unlock Parent Panel
            </button>
          </form>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            Default PIN on first setup: <span className="font-semibold tabular-nums text-[#1C1A17] dark:text-[#F3EDE0]">1234</span>. Change it inside once unlocked.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Parental Controls
          </h1>
          <p className="mt-1 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            All controls are saved locally on this device and work automatically offline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setUnlocked(false)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] px-4 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer self-start sm:self-auto"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Lock Panel</span>
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-[#1F6B54]/40 bg-[#1F6B54]/10 px-4 py-2.5 text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">
          {statusMsg}
        </div>
      )}

      {/* Goals, Time Limit & Voice Permissions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Study Limits &amp; Goals
          </h2>

          <label className="block space-y-2">
            <div className="flex justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <span>Daily practice goal</span>
              <span className="font-medium text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
                {parental.dailyGoalItems} items / day
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={40}
              step={5}
              value={parental.dailyGoalItems}
              onChange={(e) =>
                onUpdateParental({ ...parental, dailyGoalItems: Number(e.target.value) })
              }
              className="w-full accent-[#9E7428]"
            />
          </label>

          <div className="space-y-2">
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Daily screen time reminder</p>
            <div className="flex flex-wrap gap-2">
              {[0, 15, 20, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() =>
                    onUpdateParental({ ...parental, dailyTimeLimitMinutes: mins })
                  }
                  className={`px-3 py-1.5 text-xs rounded-lg border font-medium cursor-pointer tabular-nums ${
                    parental.dailyTimeLimitMinutes === mins
                      ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                  }`}
                >
                  {mins === 0 ? 'No limit' : `${mins} min`}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#ECE4D3] dark:border-[#2A2620] space-y-2">
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Change 4-digit Parent PIN</p>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="New 4 digits"
                className="flex-1 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2 text-sm text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums"
              />
              <button
                type="button"
                onClick={handleSavePin}
                className="rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Update PIN
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Voice &amp; Privacy Controls
          </h2>

          <div className="space-y-2">
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Default tap-to-hear language</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { code: 'ar', label: 'Arabic' },
                  { code: 'ur', label: 'Urdu' },
                  { code: 'en', label: 'English' },
                ] as { code: LanguageCode; label: string }[]
              ).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onUpdateParental({ ...parental, defaultLanguage: lang.code })}
                  className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    parental.defaultLanguage === lang.code
                      ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                      : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              <span>Voice playback speed</span>
              <span className="font-medium text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
                {parental.speechRate <= 0.85
                  ? 'Gentle (teacher)'
                  : parental.speechRate <= 1.04
                  ? 'Natural (1.0×)'
                  : 'Fluent (1.08×)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { rate: 0.78, label: 'Gentle' },
                  { rate: 1.0, label: 'Natural' },
                  { rate: 1.08, label: 'Fluent' },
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
                    className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      selected
                        ? 'border-[#9E7428] bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17]'
                        : 'border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
              Tuned to stay natural and human with no robotic slowdown.
            </p>
          </div>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
                Allow microphone voice recognition
              </p>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Turn off to disable speech-check recording completely
              </p>
            </div>
            <input
              type="checkbox"
              checked={parental.allowMicrophone}
              onChange={(e) =>
                onUpdateParental({ ...parental, allowMicrophone: e.target.checked })
              }
              className="h-4 w-4 accent-[#9E7428]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
                Strict offline audio mode
              </p>
              <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                Always use built-in device voices with zero external network calls
              </p>
            </div>
            <input
              type="checkbox"
              checked={parental.offlineOnlyAudio}
              onChange={(e) =>
                onUpdateParental({ ...parental, offlineOnlyAudio: e.target.checked })
              }
              className="h-4 w-4 accent-[#9E7428]"
            />
          </label>
        </div>
      </div>

      {/* Lesson Lock / Unlock Matrix */}
      <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Lesson Access Control
          </h2>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            Lock advanced Takhtis until your child finishes earlier lessons, or grant early access to the Advance Quran Sanctuary.
          </p>
        </div>

        <label className="flex items-center justify-between gap-4 rounded-lg border border-[#9E7428]/40 bg-[#F5EFE2] dark:bg-[#141210] px-4 py-3 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
              Early unlock Advance Level
            </p>
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Grant immediate access to the full Quran Audio Sanctuary, Hifz tracker, and Tajweed guide before all 17 Qaida lessons reach 100%.
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(parental.advanceEarlyUnlock)}
            onChange={(e) =>
              onUpdateParental({ ...parental, advanceEarlyUnlock: e.target.checked })
            }
            className="h-4 w-4 shrink-0 accent-[#9E7428]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {QAIDA_LESSONS.map((lesson) => {
            const locked = parental.lockedLessonIds.includes(lesson.id);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => toggleLessonLock(lesson.id)}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium cursor-pointer transition-colors ${
                  locked
                    ? 'border-[#9E7428]/60 bg-[#ECE4D3]/70 dark:bg-[#26231E] text-[#9E7428] dark:text-[#D2AB5D]'
                    : 'border-[#DFD5C2] dark:border-[#322E27] text-[#1C1A17] dark:text-[#F3EDE0]'
                }`}
              >
                <span className="truncate">
                  {lesson.number}. {lesson.titleEn}
                </span>
                {locked ? (
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Unlock className="h-3.5 w-3.5 shrink-0 text-[#1F6B54] dark:text-[#57B593]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Backup & Reset */}
      <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Data Backup &amp; Reset ({profile.name})
          </h2>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            Export progress JSON to transfer between tablets or restore anytime.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#8C2D53]/40 px-3.5 py-2 text-xs font-medium text-[#8C2D53] dark:text-[#E885AA] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Progress</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetProfileProgress();
                setConfirmReset(false);
                setStatusMsg(`Reset progress for ${profile.name}.`);
              }}
              className="rounded-lg bg-[#8C2D53] text-white px-3.5 py-2 text-xs font-medium cursor-pointer"
            >
              Confirm Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
