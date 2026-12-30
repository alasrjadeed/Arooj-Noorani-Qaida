import { QAIDA_LESSONS } from '../data/qaidaLessons';
import type { ChildProfile, DisplaySettings, ParentalSettings, QaidaLesson, QaidaTile, ThemePreference } from '../types';

const KEYS = {
  profiles: 'arooj_profiles_v1',
  activeProfileId: 'arooj_active_profile_v1',
  parental: 'arooj_parental_v1',
  display: 'arooj_display_v1',
  theme: 'arooj_theme',
};

export const OFFLINE_AUDIO_CACHE_NAME = 'arooj-tts-v1';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const AVATAR_COLORS = [
  '#9E7428', // Antique Gold
  '#1F6B54', // Sanctuary Emerald
  '#1F5E85', // Calm Indigo Blue
  '#8C2D53', // Muted Plum
  '#6B5A45', // Warm Umber
];

export function createDefaultProfile(name = 'Learner', age = 7, avatarColor?: string): ChildProfile {
  return {
    id: `profile_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    age,
    avatarColor: avatarColor ?? AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    lastLessonId: 1,
    createdAt: Date.now(),
    stars: 0,
    streakDays: 0,
    lastActiveDate: '',
    tileProgress: {},
    dailyActivity: {},
  };
}

export const DEFAULT_PARENTAL_SETTINGS: ParentalSettings = {
  pin: '1234',
  dailyTimeLimitMinutes: 30,
  dailyGoalItems: 10,
  lockedLessonIds: [],
  defaultLanguage: 'en',
  reciter: 'husary',
  speechRate: 1.0,
  allowMicrophone: true,
  offlineOnlyAudio: false,
  advanceEarlyUnlock: false,
};

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  colorfulMode: true,
  showTransliteration: true,
  showUrduNames: true,
  showHijjay: true,
  arabicScale: 1.15,
  arabicFont: 'amiri-quran',
  urduFont: 'noto-nastaliq',
  uiFont: 'editorial',
  englishTranslation: 'en.asad',
  urduTranslation: 'ur.jalandhry',
  prayerMethod: 1,
  asrSchool: 'hanafi',
  worldLanguage: 'none',
  deviceEdition: 'auto',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota or private mode
  }
}

export function loadProfiles(): ChildProfile[] {
  const profiles = safeRead<ChildProfile[]>(KEYS.profiles, []);
  if (profiles.length === 0) {
    const starter = createDefaultProfile('Amina', 7);
    safeWrite(KEYS.profiles, [starter]);
    return [starter];
  }
  return profiles;
}

export function saveProfiles(profiles: ChildProfile[]): void {
  safeWrite(KEYS.profiles, profiles);
}

export function loadActiveProfileId(profiles: ChildProfile[]): string {
  try {
    const stored = localStorage.getItem(KEYS.activeProfileId);
    if (stored && profiles.some((p) => p.id === stored)) {
      return stored;
    }
  } catch {
    // ignore storage access errors
  }
  return profiles[0].id;
}

export function saveActiveProfileId(id: string): void {
  try {
    localStorage.setItem(KEYS.activeProfileId, id);
  } catch {
    // ignore
  }
}

export function loadParentalSettings(): ParentalSettings {
  return { ...DEFAULT_PARENTAL_SETTINGS, ...safeRead<Partial<ParentalSettings>>(KEYS.parental, {}) };
}

export function saveParentalSettings(settings: ParentalSettings): void {
  safeWrite(KEYS.parental, settings);
}

export function loadDisplaySettings(): DisplaySettings {
  return { ...DEFAULT_DISPLAY_SETTINGS, ...safeRead<Partial<DisplaySettings>>(KEYS.display, {}) };
}

export function saveDisplaySettings(settings: DisplaySettings): void {
  safeWrite(KEYS.display, settings);
}

export function loadThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(KEYS.theme);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore
  }
  return 'system';
}

export function saveThemePreference(theme: ThemePreference): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function applyThemeToDOM(theme: ThemePreference): boolean {
  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark);
  }
  return isDark;
}

export function updateStreak(profile: ChildProfile): ChildProfile {
  const today = getTodayKey();
  if (profile.lastActiveDate === today) return profile;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
    yesterday.getDate()
  ).padStart(2, '0')}`;

  const nextStreak = profile.lastActiveDate === yKey ? profile.streakDays + 1 : 1;
  return {
    ...profile,
    streakDays: nextStreak,
    lastActiveDate: today,
  };
}

export function getResumeTarget(
  profile: ChildProfile,
  lockedLessonIds: number[] = []
): { lesson: QaidaLesson; tile: QaidaTile; tileIndex: number } {
  let lesson: QaidaLesson | undefined;

  if (profile.lastLessonId && !lockedLessonIds.includes(profile.lastLessonId)) {
    lesson = QAIDA_LESSONS.find((l) => l.id === profile.lastLessonId);
  }

  if (!lesson) {
    lesson =
      QAIDA_LESSONS.find(
        (l) =>
          !lockedLessonIds.includes(l.id) &&
          l.tiles.some((t) => !profile.tileProgress[t.id]?.mastered)
      ) ?? QAIDA_LESSONS.find((l) => !lockedLessonIds.includes(l.id)) ?? QAIDA_LESSONS[0];
  }

  let tileIndex = -1;
  if (profile.lastTileId) {
    tileIndex = lesson.tiles.findIndex((t) => t.id === profile.lastTileId);
  }
  if (tileIndex < 0) {
    tileIndex = lesson.tiles.findIndex((t) => !profile.tileProgress[t.id]?.mastered);
  }
  if (tileIndex < 0) {
    tileIndex = 0;
  }

  return {
    lesson,
    tile: lesson.tiles[tileIndex] ?? lesson.tiles[0],
    tileIndex,
  };
}

export function getLocalStorageUsageBytes(): number {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let total = 0;
  try {
    for (const key of Object.values(KEYS)) {
      const val = window.localStorage.getItem(key);
      if (val !== null) {
        total += (key.length + val.length) * 2;
      }
    }
  } catch {
    return 0;
  }
  return total;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export async function getCachedAudioCount(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  try {
    const cache = await window.caches.open(OFFLINE_AUDIO_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

function sanitizeProfile(raw: unknown, fallbackIndex: number): ChildProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<ChildProfile>;
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 40) : '';
  if (!name) return null;

  const id =
    typeof r.id === 'string' && r.id.trim().length > 0
      ? r.id.trim().slice(0, 80)
      : `profile_restored_${Date.now()}_${fallbackIndex}`;
  const age =
    typeof r.age === 'number' && Number.isFinite(r.age)
      ? Math.max(3, Math.min(18, Math.round(r.age)))
      : 7;
  const avatarColor =
    typeof r.avatarColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.avatarColor)
      ? r.avatarColor
      : AVATAR_COLORS[fallbackIndex % AVATAR_COLORS.length];
  const lastLessonId =
    typeof r.lastLessonId === 'number' && r.lastLessonId >= 1 && r.lastLessonId <= 17
      ? Math.round(r.lastLessonId)
      : 1;
  const lastTileId = typeof r.lastTileId === 'string' ? r.lastTileId.slice(0, 40) : undefined;
  const lastAdvanceSurah =
    typeof r.lastAdvanceSurah === 'number' && r.lastAdvanceSurah >= 1 && r.lastAdvanceSurah <= 114
      ? Math.round(r.lastAdvanceSurah)
      : undefined;
  const lastAdvanceAyah =
    typeof r.lastAdvanceAyah === 'number' && r.lastAdvanceAyah >= 1 && r.lastAdvanceAyah <= 300
      ? Math.round(r.lastAdvanceAyah)
      : undefined;
  const hifzProgress: Record<number, 'learning' | 'memorized'> = {};
  if (r.hifzProgress && typeof r.hifzProgress === 'object') {
    for (const [k, v] of Object.entries(r.hifzProgress)) {
      const num = Number(k);
      if (Number.isInteger(num) && num >= 1 && num <= 114 && (v === 'learning' || v === 'memorized')) {
        hifzProgress[num] = v;
      }
    }
  }
  const createdAt = typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now();
  const stars = typeof r.stars === 'number' && Number.isFinite(r.stars) ? Math.max(0, Math.round(r.stars)) : 0;
  const streakDays =
    typeof r.streakDays === 'number' && Number.isFinite(r.streakDays)
      ? Math.max(0, Math.round(r.streakDays))
      : 0;
  const lastActiveDate = typeof r.lastActiveDate === 'string' ? r.lastActiveDate.slice(0, 12) : '';
  const tileProgress = r.tileProgress && typeof r.tileProgress === 'object' ? r.tileProgress : {};
  const dailyActivity = r.dailyActivity && typeof r.dailyActivity === 'object' ? r.dailyActivity : {};

  return {
    id,
    name,
    age,
    avatarColor,
    lastLessonId,
    lastTileId,
    lastAdvanceSurah,
    lastAdvanceAyah,
    hifzProgress,
    createdAt,
    stars,
    streakDays,
    lastActiveDate,
    tileProgress,
    dailyActivity,
  };
}

export interface BackupPreview {
  ok: boolean;
  error?: string;
  exportedAt?: string;
  profiles: ChildProfile[];
  hasParental: boolean;
  hasDisplay: boolean;
}

export function parseBackupPreview(jsonString: string): BackupPreview {
  try {
    const parsed = JSON.parse(jsonString) as {
      exportedAt?: string;
      profiles?: unknown[];
      parental?: ParentalSettings;
      display?: DisplaySettings;
    };
    if (!parsed.profiles || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      return {
        ok: false,
        error: 'This file does not contain any learner profiles.',
        profiles: [],
        hasParental: false,
        hasDisplay: false,
      };
    }
    const cleanProfiles = parsed.profiles
      .map((item, idx) => sanitizeProfile(item, idx))
      .filter((item): item is ChildProfile => item !== null);
    if (cleanProfiles.length === 0) {
      return {
        ok: false,
        error: 'No valid learner profiles were found in this backup file.',
        profiles: [],
        hasParental: false,
        hasDisplay: false,
      };
    }
    return {
      ok: true,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
      profiles: cleanProfiles,
      hasParental: Boolean(parsed.parental && typeof parsed.parental === 'object'),
      hasDisplay: Boolean(parsed.display && typeof parsed.display === 'object'),
    };
  } catch {
    return {
      ok: false,
      error: 'Could not read this file. Please choose a valid Arooj Qaida JSON backup.',
      profiles: [],
      hasParental: false,
      hasDisplay: false,
    };
  }
}

export function exportAllData(): string {
  let activeProfileId = '';
  try {
    activeProfileId = localStorage.getItem(KEYS.activeProfileId) ?? '';
  } catch {
    // ignore storage access errors
  }
  return JSON.stringify(
    {
      app: 'Arooj Noorani Qaida',
      version: 2,
      exportedAt: new Date().toISOString(),
      profiles: loadProfiles(),
      activeProfileId,
      parental: loadParentalSettings(),
      display: loadDisplaySettings(),
    },
    null,
    2
  );
}

export function importAllData(
  jsonString: string,
  mode: 'replace' | 'merge' = 'replace'
): { ok: boolean; error?: string; importedCount?: number } {
  const preview = parseBackupPreview(jsonString);
  if (!preview.ok) {
    return { ok: false, error: preview.error };
  }
  try {
    const parsed = JSON.parse(jsonString) as {
      activeProfileId?: string;
      parental?: ParentalSettings;
      display?: DisplaySettings;
    };

    if (mode === 'merge') {
      const existing = loadProfiles();
      const map = new Map<string, ChildProfile>(existing.map((p) => [p.id, p]));
      for (const incoming of preview.profiles) {
        const current = map.get(incoming.id);
        if (!current) {
          map.set(incoming.id, incoming);
        } else {
          const currentMastered = Object.values(current.tileProgress).filter((t) => t.mastered).length;
          const incomingMastered = Object.values(incoming.tileProgress).filter((t) => t.mastered).length;
          const winner =
            incomingMastered > currentMastered || incoming.stars > current.stars
              ? incoming
              : current;
          const mergedHifz: Record<number, 'learning' | 'memorized'> = {
            ...(current.hifzProgress ?? {}),
          };
          for (const [k, v] of Object.entries(incoming.hifzProgress ?? {})) {
            const num = Number(k);
            if (!mergedHifz[num] || v === 'memorized') {
              mergedHifz[num] = v;
            }
          }
          map.set(incoming.id, {
            ...winner,
            hifzProgress: mergedHifz,
            tileProgress: { ...current.tileProgress, ...incoming.tileProgress },
            dailyActivity: { ...current.dailyActivity, ...incoming.dailyActivity },
          });
        }
      }
      saveProfiles(Array.from(map.values()));
    } else {
      saveProfiles(preview.profiles);
      const targetActive =
        parsed.activeProfileId && preview.profiles.some((p) => p.id === parsed.activeProfileId)
          ? parsed.activeProfileId
          : preview.profiles[0].id;
      saveActiveProfileId(targetActive);
    }

    if (preview.hasParental && parsed.parental) {
      saveParentalSettings({ ...DEFAULT_PARENTAL_SETTINGS, ...parsed.parental });
    }
    if (preview.hasDisplay && parsed.display) {
      saveDisplaySettings({ ...DEFAULT_DISPLAY_SETTINGS, ...parsed.display });
    }

    return { ok: true, importedCount: preview.profiles.length };
  } catch {
    return { ok: false, error: 'Could not save restored data to device storage.' };
  }
}

