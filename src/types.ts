export type ThemePreference = 'light' | 'dark' | 'system';

export type LanguageCode = 'en' | 'ur' | 'ar';

export type TajweedCategory =
  | 'standard'
  | 'heavy' // Musta'liyah / Mufakhkham (خ ص ض ط ظ غ ق) — classic green
  | 'throat' // Huroof Halqiyah (ء ه ع ح غ خ) — plum/rose
  | 'qalqalah' // Qalqalah (ق ط ب ج د) — amber/ochre
  | 'ghunnah' // Nasalization / Nun & Meem — warm teal/blue
  | 'madd'; // Long vowels / stretching — deep indigo/slate

export interface QaidaTile {
  id: string;
  arabic: string;
  transliteration: string;
  urduName: string;
  englishName: string;
  speechAr: string;
  speechUr: string;
  speechEn: string;
  hijjay?: string; // Spelling breakdown (e.g., "اَ + بَ = اَبَ")
  makhrajUr?: string;
  makhrajEn?: string;
  tajweedNote?: string;
  category: TajweedCategory;
  matchTokens: string[]; // Normalized strings accepted by voice recognition
}

export interface QaidaLesson {
  id: number;
  number: string;
  titleAr: string;
  titleUr: string;
  titleEn: string;
  pdfPage: string;
  summaryEn: string;
  summaryUr: string;
  instructionEn: string;
  instructionUr: string;
  instructionAr: string;
  tajweedRuleTitle: string;
  tajweedRuleDetail: string;
  tiles: QaidaTile[];
}

export interface TileProgress {
  practicedCount: number;
  mastered: boolean;
  voiceCorrect: number;
  voiceAttempts: number;
  quizCorrect: number;
  quizAttempts: number;
  lastPracticed: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  minutes: number;
  itemsPracticed: number;
  starsEarned: number;
}

export interface ChildProfile {
  id: string;
  name: string;
  age: number;
  avatarColor?: string;
  lastLessonId?: number;
  lastTileId?: string;
  lastAdvanceSurah?: number;
  lastAdvanceAyah?: number;
  hifzProgress?: Record<number, 'learning' | 'memorized'>;
  createdAt: number;
  stars: number;
  streakDays: number;
  lastActiveDate: string;
  tileProgress: Record<string, TileProgress>;
  dailyActivity: Record<string, DailyActivity>;
}

export interface ParentalSettings {
  pin: string; // 4-digit parent PIN
  dailyTimeLimitMinutes: number; // 0 = unlimited
  dailyGoalItems: number;
  lockedLessonIds: number[];
  defaultLanguage: LanguageCode;
  reciter: 'husary' | 'alafasy' | 'minshawi' | 'maher' | 'ghamadi';
  speechRate: number; // 0.78 to 1.08
  allowMicrophone: boolean;
  offlineOnlyAudio: boolean;
  advanceEarlyUnlock?: boolean;
}

export type ArabicFontId =
  | 'amiri-quran'
  | 'scheherazade'
  | 'noto-naskh'
  | 'amiri'
  | 'lateef'
  | 'harmattan';

export type UrduFontId = 'noto-nastaliq' | 'gulzar' | 'noto-naskh-ur';

export type UiFontId = 'editorial' | 'literata' | 'nunito';

export type EnglishTranslationId =
  | 'en.asad'
  | 'en.sahih'
  | 'en.pickthall'
  | 'en.yusufali'
  | 'en.hilali'
  | 'en.shakir'
  | 'en.qarai';

export type UrduTranslationId =
  | 'ur.jalandhry'
  | 'ur.kanzuliman'
  | 'ur.junagarhi'
  | 'ur.maududi'
  | 'ur.qadri'
  | 'ur.ahmedali'
  | 'ur.jawadi'
  | 'ur.najafi';

export type AsrSchoolId = 'hanafi' | 'shafi' | 'jafari';

export type WorldLanguageId =
  | 'none'
  | 'id'
  | 'tr'
  | 'bn'
  | 'ms'
  | 'fr'
  | 'es'
  | 'fa'
  | 'hi'
  | 'ru'
  | 'de';

export type DeviceEdition = 'auto' | 'web' | 'phone' | 'tablet' | 'tv';

export interface DisplaySettings {
  colorfulMode: boolean;
  showTransliteration: boolean;
  showUrduNames: boolean;
  showHijjay: boolean;
  arabicScale: number; // 1.0 to 1.45
  arabicFont?: ArabicFontId;
  urduFont?: UrduFontId;
  uiFont?: UiFontId;
  englishTranslation?: EnglishTranslationId;
  urduTranslation?: UrduTranslationId;
  prayerMethod?: number;
  asrSchool?: AsrSchoolId;
  worldLanguage?: WorldLanguageId;
  deviceEdition?: DeviceEdition;
}

export interface SurahWord {
  id: string;
  position: number;
  textUthmani: string;
  transliteration?: string;
  translationEn?: string;
  audioKey?: string; // e.g., '001_001_001' for /api/qari?type=wbw
}

export interface SurahAyah {
  numberInSurah: number;
  globalNumber?: number;
  textAr: string;
  textEn: string;
  textUr: string;
  textExtra?: string;
  words: SurahWord[];
}

export interface CachedSurahData {
  number: number;
  nameAr: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  hasWordByWord: boolean;
  enEdition?: string;
  urEdition?: string;
  extraEdition?: string;
  cachedAt: number;
  source: string;
  ayahs: SurahAyah[];
}

export type AppView =
  | 'cover'
  | 'home'
  | 'lesson'
  | 'quran'
  | 'surahs'
  | 'advance'
  | 'progress'
  | 'parents'
  | 'settings';

