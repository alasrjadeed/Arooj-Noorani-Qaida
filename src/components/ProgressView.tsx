import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  HardDrive,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { QAIDA_LESSONS, TOTAL_QAIDA_TILES } from '../data/qaidaLessons';
import type { ChildProfile, ParentalSettings } from '../types';
import {
  AVATAR_COLORS,
  exportAllData,
  formatBytes,
  getCachedAudioCount,
  getLocalStorageUsageBytes,
  getResumeTarget,
  getTodayKey,
  importAllData,
  parseBackupPreview,
  type BackupPreview,
} from '../utils/storage';
import { getCachedSurahNumbers } from '../utils/surahCache';

interface ProgressViewProps {
  profiles: ChildProfile[];
  activeProfile: ChildProfile;
  parental: ParentalSettings;
  onSelectProfile: (id: string) => void;
  onAddProfile: (name: string, age: number, avatarColor?: string) => void;
  onUpdateProfile: (
    id: string,
    patch: Partial<Pick<ChildProfile, 'name' | 'age' | 'avatarColor'>>
  ) => void;
  onDeleteProfile: (id: string) => void;
  onOpenLesson: (lessonId: number, tileId?: string) => void;
  onReloadFromBackup: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  profiles,
  activeProfile,
  parental,
  onSelectProfile,
  onAddProfile,
  onUpdateProfile,
  onDeleteProfile,
  onOpenLesson,
  onReloadFromBackup,
}) => {
  // Add learner form state
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState(7);
  const [newColor, setNewColor] = useState(AVATAR_COLORS[1]);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState(7);
  const [editColor, setEditColor] = useState(AVATAR_COLORS[0]);

  // Inline delete confirmation (no window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Local device storage & offline voice clip metrics
  const [storageBytes, setStorageBytes] = useState(0);
  const [cachedAudioCount, setCachedAudioCount] = useState(0);
  const [cachedSurahCount, setCachedSurahCount] = useState(0);

  // Backup & Restore state (no PIN gate required)
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [pendingRestore, setPendingRestore] = useState<{
    raw: string;
    fileName: string;
    preview: BackupPreview;
  } | null>(null);

  useEffect(() => {
    setStorageBytes(getLocalStorageUsageBytes());
  }, [profiles, activeProfile]);

  useEffect(() => {
    let active = true;
    void getCachedAudioCount().then((count) => {
      if (active) setCachedAudioCount(count);
    });
    void getCachedSurahNumbers().then((list) => {
      if (active) setCachedSurahCount(list.length);
    });
    return () => {
      active = false;
    };
  }, []);

  const resumeTarget = useMemo(
    () => getResumeTarget(activeProfile, parental.lockedLessonIds),
    [activeProfile, parental.lockedLessonIds]
  );

  const metrics = useMemo(() => {
    const entries = Object.values(activeProfile.tileProgress);
    const mastered = entries.filter((e) => e.mastered).length;
    const totalVoiceAttempts = entries.reduce((s, e) => s + e.voiceAttempts, 0);
    const totalVoiceCorrect = entries.reduce((s, e) => s + e.voiceCorrect, 0);
    const totalQuizAttempts = entries.reduce((s, e) => s + e.quizAttempts, 0);
    const totalQuizCorrect = entries.reduce((s, e) => s + e.quizCorrect, 0);

    const accuracy =
      totalVoiceAttempts + totalQuizAttempts > 0
        ? Math.round(
            ((totalVoiceCorrect + totalQuizCorrect) /
              (totalVoiceAttempts + totalQuizAttempts)) *
              100
          )
        : 0;

    return {
      mastered,
      overallPct: Math.round((mastered / Math.max(1, TOTAL_QAIDA_TILES)) * 100),
      accuracy,
      totalAttempts: totalVoiceAttempts + totalQuizAttempts,
    };
  }, [activeProfile.tileProgress]);

  const last7Days = useMemo(() => {
    const days: { key: string; label: string; count: number; stars: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const act = activeProfile.dailyActivity[key];
      days.push({
        key,
        label,
        count: act?.itemsPracticed ?? 0,
        stars: act?.starsEarned ?? 0,
      });
    }
    return days;
  }, [activeProfile.dailyActivity]);

  const maxDayCount = Math.max(5, ...last7Days.map((d) => d.count));

  const needsPractice = useMemo(() => {
    const items: {
      lessonId: number;
      tileId: string;
      lessonTitle: string;
      arabic: string;
      englishName: string;
      misses: number;
    }[] = [];
    for (const lesson of QAIDA_LESSONS) {
      for (const tile of lesson.tiles) {
        const p = activeProfile.tileProgress[tile.id];
        if (!p) continue;
        const misses = p.voiceAttempts - p.voiceCorrect + (p.quizAttempts - p.quizCorrect);
        if (misses > 0 && !p.mastered) {
          items.push({
            lessonId: lesson.id,
            tileId: tile.id,
            lessonTitle: `Lesson ${lesson.number}`,
            arabic: tile.arabic,
            englishName: tile.englishName,
            misses,
          });
        }
      }
    }
    return items.sort((a, b) => b.misses - a.misses).slice(0, 8);
  }, [activeProfile.tileProgress]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddProfile(trimmed, Math.max(3, Math.min(18, newAge)), newColor);
    setNewName('');
    setNewAge(7);
    setNewColor(AVATAR_COLORS[(profiles.length + 1) % AVATAR_COLORS.length]);
    setShowAdd(false);
  };

  const startEdit = (profile: ChildProfile) => {
    setEditingId(profile.id);
    setEditName(profile.name);
    setEditAge(profile.age);
    setEditColor(profile.avatarColor ?? AVATAR_COLORS[0]);
    setConfirmDeleteId(null);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const trimmed = editName.trim();
    if (!trimmed) return;
    onUpdateProfile(editingId, {
      name: trimmed,
      age: Math.max(3, Math.min(18, editAge)),
      avatarColor: editColor,
    });
    setEditingId(null);
  };

  const handleExportBackup = async () => {
    setBackupMessage(null);
    const json = exportAllData();
    const fileName = `arooj-qaida-backup-${getTodayKey()}.json`;
    const blob = new Blob([json], { type: 'application/json' });

    // Prefer mobile Web Share API for direct Save to Files / Share sheet
    try {
      if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.canShare) {
        const file = new File([blob], fileName, { type: 'application/json' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Arooj Noorani Qaida Backup',
            text: `Offline learner progress backup (${profiles.length} ${
              profiles.length === 1 ? 'profile' : 'profiles'
            }).`,
          });
          setBackupMessage({
            type: 'success',
            text: `Backup ready to save or share as ${fileName}.`,
          });
          return;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setBackupMessage({ type: 'info', text: 'Backup share cancelled.' });
        return;
      }
      // Fall through to standard download
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupMessage({
      type: 'success',
      text: `Saved ${fileName} to your device (${formatBytes(blob.size)}).`,
    });
  };

  const handlePickRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupMessage(null);
    try {
      const raw = await file.text();
      const preview = parseBackupPreview(raw);
      if (!preview.ok) {
        setPendingRestore(null);
        setBackupMessage({ type: 'error', text: preview.error ?? 'Invalid backup file.' });
        return;
      }
      setPendingRestore({ raw, fileName: file.name, preview });
    } catch {
      setPendingRestore(null);
      setBackupMessage({
        type: 'error',
        text: 'Could not read the selected file from your device.',
      });
    }
  };

  const handleConfirmRestore = (mode: 'merge' | 'replace') => {
    if (!pendingRestore) return;
    const res = importAllData(pendingRestore.raw, mode);
    if (!res.ok) {
      setBackupMessage({ type: 'error', text: res.error ?? 'Restore failed.' });
      return;
    }
    onReloadFromBackup();
    setStorageBytes(getLocalStorageUsageBytes());
    setPendingRestore(null);
    setBackupMessage({
      type: 'success',
      text:
        mode === 'merge'
          ? `Merged ${res.importedCount} ${res.importedCount === 1 ? 'profile' : 'profiles'} from ${pendingRestore.fileName}.`
          : `Restored ${res.importedCount} ${res.importedCount === 1 ? 'profile' : 'profiles'} from ${pendingRestore.fileName}.`,
    });
  };

  const activeColor = activeProfile.avatarColor ?? AVATAR_COLORS[0];

  return (
    <div className="space-y-9">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Learner Profiles &amp; Progress
          </h1>
          <p className="mt-1 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Saved locally on this device with no login or internet needed. Back up or restore profiles anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowAdd((v) => !v);
            setEditingId(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2.5 text-xs font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Child</span>
        </button>
      </div>

      {/* Add Learner Inline Form */}
      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[#9E7428]/50 dark:border-[#D2AB5D]/50 bg-[#FBF8F1] dark:bg-[#1C1A17] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
              Create Child Profile (Offline)
            </h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              aria-label="Close add child form"
              className="text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <label className="sm:col-span-5 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Child&apos;s Name
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Yusuf"
                maxLength={40}
                required
                className="mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2 text-sm text-[#1C1A17] dark:text-[#F3EDE0]"
              />
            </label>
            <label className="sm:col-span-2 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Age
              <input
                type="number"
                min={3}
                max={18}
                value={newAge}
                onChange={(e) => setNewAge(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-3 py-2 text-sm text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums"
              />
            </label>
            <div className="sm:col-span-3 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
              Avatar Color
              <div className="mt-2 flex items-center gap-2">
                {AVATAR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNewColor(color)}
                    aria-label={`Choose avatar color ${color}`}
                    className={`h-7 w-7 rounded-full cursor-pointer transition-transform ${
                      newColor === color ? 'ring-2 ring-offset-2 ring-[#1C1A17] dark:ring-[#F5EFE2] dark:ring-offset-[#1C1A17] scale-105' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                className="w-full rounded-lg bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2 text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Create
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Active Child Continue Banner */}
      <section className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <div
            className="h-14 w-14 rounded-full shrink-0 flex items-center justify-center text-white font-display text-2xl font-semibold"
            style={{ backgroundColor: activeColor }}
            aria-hidden="true"
          >
            {activeProfile.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D]">
              Active learner · Age <span className="tabular-nums">{activeProfile.age}</span> · Saved on device
            </p>
            <h2 className="font-display text-2xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0] truncate">
              {activeProfile.name}
            </h2>
            <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>
                Resume at Lesson {resumeTarget.lesson.number}: {resumeTarget.lesson.titleEn}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5 text-[#1C1A17] dark:text-[#F3EDE0] font-medium">
                <span className="font-quran text-lg leading-none" dir="rtl">
                  {resumeTarget.tile.arabic}
                </span>
                <span>({resumeTarget.tile.englishName})</span>
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenLesson(resumeTarget.lesson.id, resumeTarget.tile.id)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-5 py-3 text-sm font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>Continue Lesson {resumeTarget.lesson.number}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </section>

      {/* Child Profile Switcher Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Children on This Device ({profiles.length})
          </h2>
          <span className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            Tap a child to switch &amp; resume
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.map((p) => {
            const isActive = p.id === activeProfile.id;
            const isEditing = editingId === p.id;
            const isConfirmingDelete = confirmDeleteId === p.id;
            const mastered = Object.values(p.tileProgress).filter((t) => t.mastered).length;
            const pct = Math.round((mastered / Math.max(1, TOTAL_QAIDA_TILES)) * 100);
            const target = getResumeTarget(p, parental.lockedLessonIds);
            const color = p.avatarColor ?? AVATAR_COLORS[0];

            if (isEditing) {
              return (
                <form
                  key={p.id}
                  onSubmit={saveEdit}
                  className="rounded-xl border border-[#9E7428] dark:border-[#D2AB5D] bg-[#FBF8F1] dark:bg-[#1C1A17] p-4 space-y-3"
                >
                  <div className="grid grid-cols-3 gap-2">
                    <label className="col-span-2 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                      Name
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={40}
                        required
                        className="mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-2.5 py-1.5 text-sm text-[#1C1A17] dark:text-[#F3EDE0]"
                      />
                    </label>
                    <label className="col-span-1 text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                      Age
                      <input
                        type="number"
                        min={3}
                        max={18}
                        value={editAge}
                        onChange={(e) => setEditAge(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#F5EFE2] dark:bg-[#141210] px-2.5 py-1.5 text-sm text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {AVATAR_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setEditColor(c)}
                          aria-label={`Set color ${c}`}
                          className={`h-6 w-6 rounded-full cursor-pointer ${
                            editColor === c ? 'ring-2 ring-offset-1 ring-[#1C1A17] dark:ring-[#F5EFE2] dark:ring-offset-[#1C1A17]' : ''
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-md border border-[#DFD5C2] dark:border-[#322E27] px-2.5 py-1 text-xs text-[#5C5449] dark:text-[#B8AF9E] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-md bg-[#1C1A17] dark:bg-[#F5EFE2] text-[#F5EFE2] dark:text-[#1C1A17] px-2.5 py-1 text-xs font-medium cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={p.id}
                className={`rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                  isActive
                    ? 'border-[#9E7428] dark:border-[#D2AB5D] bg-[#ECE4D3]/60 dark:bg-[#26231E]'
                    : 'border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectProfile(p.id)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div
                      className="h-10 w-10 rounded-full shrink-0 flex items-center justify-center text-white font-display text-base font-semibold"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    >
                      {p.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-[#1C1A17] dark:text-[#F3EDE0] truncate">
                        {p.name}
                      </p>
                      <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                        Age {p.age} · Lesson {target.lesson.number} · {pct}%
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(p)}
                      aria-label={`Edit profile ${p.name}`}
                      className="p-1.5 rounded-md text-[#5C5449] dark:text-[#B8AF9E] hover:bg-[#ECE4D3] dark:hover:bg-[#322E27] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {profiles.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(isConfirmingDelete ? null : p.id)}
                        aria-label={`Remove profile ${p.name}`}
                        className="p-1.5 rounded-md text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#8C2D53] hover:bg-[#ECE4D3] dark:hover:bg-[#322E27] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isConfirmingDelete ? (
                  <div className="pt-2 border-t border-[#DFD5C2] dark:border-[#322E27] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#8C2D53] dark:text-[#E598B5] font-medium">
                      Remove {p.name}?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded border border-[#DFD5C2] dark:border-[#322E27] text-[#5C5449] dark:text-[#B8AF9E] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProfile(p.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 rounded bg-[#8C2D53] text-white font-medium cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-[#DFD5C2]/70 dark:border-[#322E27] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                      {p.stars} stars · {isActive ? 'Selected' : 'Tap to switch'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProfile(p.id);
                        onOpenLesson(target.lesson.id, target.tile.id);
                      }}
                      className="inline-flex items-center gap-1 font-medium text-[#9E7428] dark:text-[#D2AB5D] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <span>Continue</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Local Mobile Backup & Restore (Direct, Zero Login, Zero DB) */}
      <section className="rounded-2xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0] flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
              <span>Mobile Backup &amp; Restore</span>
            </h2>
            <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] leading-relaxed">
              Every child&apos;s progress is stored directly inside your phone or browser—no account or cloud database required. Export a small backup file to keep it safe or transfer it to another device.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1C1A17] text-[#F5EFE2] dark:bg-[#F5EFE2] dark:text-[#1C1A17] px-4 py-2.5 text-xs font-medium hover:bg-[#332E27] dark:hover:bg-[#E4DAC6] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Backup to Device</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handlePickRestoreFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-transparent text-[#1C1A17] dark:text-[#F3EDE0] px-4 py-2.5 text-xs font-medium hover:bg-[#ECE4D3] dark:hover:bg-[#26231E] cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restore from Device</span>
            </button>
          </div>
        </div>

        {/* Real on-device storage metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-[#ECE4D3] dark:border-[#2A2620] pt-4 text-xs">
          <div>
            <p className="text-[#5C5449] dark:text-[#B8AF9E]">Progress data</p>
            <p className="mt-0.5 text-sm font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
              {formatBytes(storageBytes)}
            </p>
          </div>
          <div>
            <p className="text-[#5C5449] dark:text-[#B8AF9E]">Surahs saved offline</p>
            <p className="mt-0.5 text-sm font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
              {cachedSurahCount} / 114
            </p>
          </div>
          <div>
            <p className="text-[#5C5449] dark:text-[#B8AF9E]">Offline voices saved</p>
            <p className="mt-0.5 text-sm font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
              {cachedAudioCount} clips
            </p>
          </div>
          <div>
            <p className="text-[#5C5449] dark:text-[#B8AF9E]">Profiles on device</p>
            <p className="mt-0.5 text-sm font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
              {profiles.length}
            </p>
          </div>
        </div>

        {/* Pending Restore File Confirmation */}
        {pendingRestore && (
          <div className="rounded-xl border border-[#9E7428]/60 dark:border-[#D2AB5D]/60 bg-[#ECE4D3]/70 dark:bg-[#26231E] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
                  Ready to restore: {pendingRestore.fileName}
                </p>
                <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
                  Found {pendingRestore.preview.profiles.length}{' '}
                  {pendingRestore.preview.profiles.length === 1 ? 'child profile' : 'child profiles'}:{' '}
                  <strong className="text-[#1C1A17] dark:text-[#F3EDE0]">
                    {pendingRestore.preview.profiles.map((p) => p.name).join(', ')}
                  </strong>
                  {pendingRestore.preview.exportedAt
                    ? ` · Exported ${new Date(pendingRestore.preview.exportedAt).toLocaleDateString()}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                aria-label="Cancel restore"
                className="text-[#5C5449] dark:text-[#B8AF9E] hover:text-[#1C1A17] dark:hover:text-[#F3EDE0] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleConfirmRestore('merge')}
                className="rounded-lg bg-[#1F6B54] text-white px-3.5 py-2 text-xs font-medium hover:bg-[#195643] cursor-pointer"
              >
                Merge with Current Profiles
              </button>
              <button
                type="button"
                onClick={() => handleConfirmRestore('replace')}
                className="rounded-lg border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0] px-3.5 py-2 text-xs font-medium hover:bg-[#ECE4D3] dark:hover:bg-[#322E27] cursor-pointer"
              >
                Replace All Local Profiles
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="px-3 py-2 text-xs text-[#5C5449] dark:text-[#B8AF9E] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {backupMessage && (
          <p
            className={`text-xs font-medium ${
              backupMessage.type === 'success'
                ? 'text-[#1F6B54] dark:text-[#57B593]'
                : backupMessage.type === 'error'
                ? 'text-[#8C2D53] dark:text-[#E598B5]'
                : 'text-[#5C5449] dark:text-[#B8AF9E]'
            }`}
          >
            {backupMessage.text}
          </p>
        )}
      </section>

      {/* 4 Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Completion</p>
          <p className="mt-1 font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
            {metrics.overallPct}%
          </p>
          <p className="mt-1 text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
            {metrics.mastered} / {TOTAL_QAIDA_TILES} items
          </p>
        </div>
        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Voice &amp; quiz accuracy</p>
          <p className="mt-1 font-display text-3xl font-semibold text-[#1F6B54] dark:text-[#57B593] tabular-nums">
            {metrics.accuracy}%
          </p>
          <p className="mt-1 text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
            {metrics.totalAttempts} total checks
          </p>
        </div>
        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Total stars</p>
          <p className="mt-1 font-display text-3xl font-semibold text-[#9E7428] dark:text-[#D2AB5D] tabular-nums">
            {activeProfile.stars}
          </p>
          <p className="mt-1 text-xs text-[#5C5449] dark:text-[#B8AF9E]">Saved offline on device</p>
        </div>
        <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-5">
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Daily streak</p>
          <p className="mt-1 font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
            {activeProfile.streakDays}d
          </p>
          <p className="mt-1 text-xs text-[#5C5449] dark:text-[#B8AF9E]">Keep reading daily</p>
        </div>
      </div>

      {/* Two-column Analytics: 7-day bar chart + Needs Extra Practice */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6">
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Last 7 Days Activity
          </h2>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">Items practiced per day</p>
          <div className="mt-6 grid grid-cols-7 gap-3 items-end h-44">
            {last7Days.map((day) => {
              const heightPct = Math.round((day.count / maxDayCount) * 100);
              return (
                <div key={day.key} className="flex flex-col items-center justify-end h-full gap-2">
                  <span className="text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
                    {day.count}
                  </span>
                  <div className="w-full max-w-[36px] flex-1 flex items-end bg-[#ECE4D3]/60 dark:bg-[#26231E] rounded-t-md overflow-hidden">
                    <div
                      className="w-full bg-[#9E7428] dark:bg-[#D2AB5D] rounded-t-md transition-all"
                      style={{ height: `${Math.max(day.count > 0 ? 10 : 0, heightPct)}%` }}
                    />
                  </div>
                  <span className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6">
          <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Needs Extra Practice
          </h2>
          <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E]">
            Letters or words missed during voice checks or quizzes
          </p>

          {needsPractice.length === 0 ? (
            <p className="mt-8 text-sm text-[#5C5449] dark:text-[#B8AF9E]">
              No missed items right now. Start a voice quiz inside any lesson to pinpoint letters to review.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#ECE4D3] dark:divide-[#2A2620]">
              {needsPractice.map((item) => (
                <li key={item.tileId} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="font-quran text-2xl text-[#1C1A17] dark:text-[#F3EDE0] min-w-[44px] text-center"
                      dir="rtl"
                    >
                      {item.arabic}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0]">
                        {item.englishName}
                      </p>
                      <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                        {item.lessonTitle} · {item.misses} {item.misses === 1 ? 'retry' : 'retries'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenLesson(item.lessonId, item.tileId)}
                    className="text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Review
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Per-Lesson Mastery Table */}
      <div className="rounded-xl border border-[#DFD5C2] dark:border-[#322E27] bg-[#FBF8F1] dark:bg-[#1C1A17] p-6">
        <h2 className="font-display text-lg font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
          Lesson-by-Lesson Mastery
        </h2>
        <div className="mt-4 divide-y divide-[#ECE4D3] dark:divide-[#2A2620]">
          {QAIDA_LESSONS.map((lesson) => {
            const done = lesson.tiles.filter((t) => activeProfile.tileProgress[t.id]?.mastered).length;
            const pct = Math.round((done / Math.max(1, lesson.tiles.length)) * 100);
            const isLast = activeProfile.lastLessonId === lesson.id;
            return (
              <div
                key={lesson.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#1C1A17] dark:text-[#F3EDE0] truncate">
                    Lesson {lesson.number}: {lesson.titleEn}
                    {isLast && (
                      <span className="ml-2 text-xs font-normal text-[#9E7428] dark:text-[#D2AB5D]">
                        · Last opened
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[#5C5449] dark:text-[#B8AF9E] tabular-nums">
                    {done} of {lesson.tiles.length} mastered
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-32 h-1.5 rounded-full bg-[#ECE4D3] dark:bg-[#2A2620] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        pct === 100 ? 'bg-[#1F6B54] dark:bg-[#57B593]' : 'bg-[#9E7428] dark:bg-[#D2AB5D]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] tabular-nums">
                    {pct}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLesson(
                        lesson.id,
                        isLast ? activeProfile.lastTileId : undefined
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9E7428] dark:text-[#D2AB5D] hover:underline cursor-pointer"
                  >
                    <span>{isLast ? 'Resume' : 'Open'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
