import type {
  AsrSchoolId,
  DeviceEdition,
  EnglishTranslationId,
  UrduTranslationId,
  WorldLanguageId,
} from '../types';

export interface TranslationOption<T extends string> {
  id: T;
  name: string;
  scholar: string;
  schoolNote: string;
}

export const ENGLISH_TRANSLATIONS: TranslationOption<EnglishTranslationId>[] = [
  {
    id: 'en.asad',
    name: 'Muhammad Asad',
    scholar: 'The Message of the Quran',
    schoolNote: 'Thoughtful & literary',
  },
  {
    id: 'en.sahih',
    name: 'Saheeh International',
    scholar: 'Riyadh · Modern Standard',
    schoolNote: 'Clear & direct',
  },
  {
    id: 'en.pickthall',
    name: 'Marmaduke Pickthall',
    scholar: 'The Meaning of the Glorious Koran',
    schoolNote: 'Classic Sunni',
  },
  {
    id: 'en.yusufali',
    name: 'Abdullah Yusuf Ali',
    scholar: 'Traditional South Asian',
    schoolNote: 'Devotional & classic',
  },
  {
    id: 'en.hilali',
    name: 'Hilali & Khan',
    scholar: 'The Noble Quran',
    schoolNote: 'Ahl-e-Hadith / Salafi',
  },
  {
    id: 'en.shakir',
    name: 'M. H. Shakir',
    scholar: 'Popular Jafari / Shia edition',
    schoolNote: 'Jafari (Shia)',
  },
  {
    id: 'en.qarai',
    name: 'Ali Quli Qarai',
    scholar: 'The Quran with a Phrase-by-Phrase Translation',
    schoolNote: 'Jafari (Shia)',
  },
];

export const URDU_TRANSLATIONS: TranslationOption<UrduTranslationId>[] = [
  {
    id: 'ur.jalandhry',
    name: 'Fateh Muhammad Jalandhry',
    scholar: 'فتح محمد جالندھری',
    schoolNote: 'Classic · widely accepted',
  },
  {
    id: 'ur.kanzuliman',
    name: 'Kanzul Iman (Ahmad Raza Khan)',
    scholar: 'کنز الایمان — احمد رضا خان',
    schoolNote: 'Barelvi · Hanafi',
  },
  {
    id: 'ur.junagarhi',
    name: 'Muhammad Junagarhi',
    scholar: 'محمد جوناگڑھی',
    schoolNote: 'Ahl-e-Hadith · Salafi',
  },
  {
    id: 'ur.maududi',
    name: 'Tafhim-ul-Quran (Maududi)',
    scholar: 'تفہیم القرآن — مودودی',
    schoolNote: 'Contemporary · explanatory',
  },
  {
    id: 'ur.qadri',
    name: 'Irfan-ul-Quran (Tahir-ul-Qadri)',
    scholar: 'عرفان القرآن — طاہر القادری',
    schoolNote: 'Barelvi · modern Urdu',
  },
  {
    id: 'ur.ahmedali',
    name: 'Ahmed Ali',
    scholar: 'احمد علی',
    schoolNote: 'Literary modern Urdu',
  },
  {
    id: 'ur.jawadi',
    name: 'Allama Zeeshan Haider Jawadi',
    scholar: 'علامہ ذیشان حیدر جوادی',
    schoolNote: 'Jafari (Shia)',
  },
  {
    id: 'ur.najafi',
    name: 'Muhammad Husain Najafi',
    scholar: 'محمد حسین نجفی',
    schoolNote: 'Jafari (Shia)',
  },
];

export interface PrayerMethodOption {
  id: number;
  name: string;
  region: string;
  angles: string;
}

/**
 * Standard global prayer calculation method IDs (Aladhan-compatible).
 */
export const PRAYER_METHODS: PrayerMethodOption[] = [
  {
    id: 0,
    name: 'Shia Ithna-Ashari (Leva Institute, Qom)',
    region: 'Jafari / Shia global standard',
    angles: 'Fajr 16° · Maghrib 4° · Isha 14°',
  },
  {
    id: 1,
    name: 'University of Islamic Sciences, Karachi',
    region: 'Pakistan, India, Bangladesh · Hanafi',
    angles: 'Fajr 18° · Isha 18°',
  },
  {
    id: 2,
    name: 'Islamic Society of North America (ISNA)',
    region: 'USA & Canada',
    angles: 'Fajr 15° · Isha 15°',
  },
  {
    id: 3,
    name: 'Muslim World League (MWL)',
    region: 'Europe, Far East, global default',
    angles: 'Fajr 18° · Isha 17°',
  },
  {
    id: 4,
    name: 'Umm Al-Qura University, Makkah',
    region: 'Saudi Arabia & Gulf',
    angles: 'Fajr 18.5° · Isha 90 min',
  },
  {
    id: 5,
    name: 'Egyptian General Authority of Survey',
    region: 'Egypt, Africa, Levant',
    angles: 'Fajr 19.5° · Isha 17.5°',
  },
  {
    id: 7,
    name: 'Institute of Geophysics, University of Tehran',
    region: 'Iran & Jafari (Shia) communities',
    angles: 'Fajr 17.7° · Maghrib 4.5° · Isha 14°',
  },
  {
    id: 8,
    name: 'Gulf Region',
    region: 'UAE & surrounding Gulf',
    angles: 'Fajr 19.5° · Isha 90 min',
  },
  {
    id: 9,
    name: 'Kuwait',
    region: 'Kuwait Ministry of Awqaf',
    angles: 'Fajr 18° · Isha 17.5°',
  },
  {
    id: 10,
    name: 'Qatar',
    region: 'Qatar Ministry of Awqaf',
    angles: 'Fajr 18° · Isha 90 min',
  },
  {
    id: 11,
    name: 'MUIS, Singapore',
    region: 'Singapore & Southeast Asia',
    angles: 'Fajr 20° · Isha 18°',
  },
  {
    id: 12,
    name: 'UOIF, France',
    region: 'France & Western Europe',
    angles: 'Fajr 12° · Isha 12°',
  },
  {
    id: 13,
    name: 'Diyanet, Turkey',
    region: 'Turkey & Turkish diaspora',
    angles: 'Fajr 18° · Isha 17°',
  },
  {
    id: 15,
    name: 'Moonsighting Committee Worldwide',
    region: 'Global adaptive latitude',
    angles: 'Shafaq general',
  },
];

export interface AsrSchoolOption {
  id: AsrSchoolId;
  aladhanCode: 0 | 1;
  label: string;
  shortLabel: string;
  detail: string;
}

export const ASR_SCHOOLS: AsrSchoolOption[] = [
  {
    id: 'hanafi',
    aladhanCode: 1,
    label: 'Hanafi (Later Asr)',
    shortLabel: 'Hanafi',
    detail: 'Shadow equals 2× object height plus noon shadow.',
  },
  {
    id: 'shafi',
    aladhanCode: 0,
    label: "Standard (Shafi'i, Maliki, Hanbali)",
    shortLabel: "Shafi'i / Standard",
    detail: 'Shadow equals 1× object height plus noon shadow.',
  },
  {
    id: 'jafari',
    aladhanCode: 0,
    label: 'Jafari (Shia / Ithna Ashari)',
    shortLabel: 'Jafari (Shia)',
    detail: '1× shadow Asr with Jafari Maghrib twilight (~4°–4.5°).',
  },
];

export interface SchoolPreset {
  id: string;
  label: string;
  subtitle: string;
  englishTranslation: EnglishTranslationId;
  urduTranslation: UrduTranslationId;
  prayerMethod: number;
  asrSchool: AsrSchoolId;
}

export const SCHOOL_OF_THOUGHT_PRESETS: SchoolPreset[] = [
  {
    id: 'hanafi-south-asia',
    label: 'Hanafi · South Asia',
    subtitle: 'Jalandhry · Yusuf Ali · Karachi',
    englishTranslation: 'en.yusufali',
    urduTranslation: 'ur.jalandhry',
    prayerMethod: 1,
    asrSchool: 'hanafi',
  },
  {
    id: 'barelvi-hanafi',
    label: 'Barelvi · Hanafi',
    subtitle: 'Kanzul Iman · Pickthall · Karachi',
    englishTranslation: 'en.pickthall',
    urduTranslation: 'ur.kanzuliman',
    prayerMethod: 1,
    asrSchool: 'hanafi',
  },
  {
    id: 'ahl-e-hadith',
    label: 'Ahl-e-Hadith · Salafi',
    subtitle: 'Junagarhi · Hilali & Khan · Makkah',
    englishTranslation: 'en.hilali',
    urduTranslation: 'ur.junagarhi',
    prayerMethod: 4,
    asrSchool: 'shafi',
  },
  {
    id: 'shafi-standard',
    label: "Shafi'i · Maliki · Hanbali",
    subtitle: 'Jalandhry · Saheeh Int. · MWL',
    englishTranslation: 'en.sahih',
    urduTranslation: 'ur.jalandhry',
    prayerMethod: 3,
    asrSchool: 'shafi',
  },
  {
    id: 'jafari-qom',
    label: 'Jafari (Shia) · Qom',
    subtitle: 'Jawadi · Shakir · Leva Institute',
    englishTranslation: 'en.shakir',
    urduTranslation: 'ur.jawadi',
    prayerMethod: 0,
    asrSchool: 'jafari',
  },
  {
    id: 'jafari-tehran',
    label: 'Jafari (Shia) · Tehran',
    subtitle: 'Najafi · Qarai · Tehran',
    englishTranslation: 'en.qarai',
    urduTranslation: 'ur.najafi',
    prayerMethod: 7,
    asrSchool: 'jafari',
  },
  {
    id: 'contemporary-isna',
    label: 'Contemporary · ISNA',
    subtitle: 'Tafhim · Muhammad Asad · ISNA',
    englishTranslation: 'en.asad',
    urduTranslation: 'ur.maududi',
    prayerMethod: 2,
    asrSchool: 'shafi',
  },
];

export interface WorldLanguageOption {
  id: WorldLanguageId;
  name: string;
  nativeName: string;
  region: string;
  editionId: string; // verified api.alquran.cloud edition (empty for 'none')
  translatorName: string;
  greetingText: string;
  ttsSupported: boolean;
  rtl?: boolean;
}

export const WORLD_LANGUAGES: WorldLanguageOption[] = [
  {
    id: 'none',
    name: 'None (Arabic, Urdu & English only)',
    nativeName: 'Default',
    region: 'Core trilingual mode',
    editionId: '',
    translatorName: '',
    greetingText: '',
    ttsSupported: false,
  },
  {
    id: 'id',
    name: 'Indonesian',
    nativeName: 'Bahasa Indonesia',
    region: 'Indonesia',
    editionId: 'id.indonesian',
    translatorName: 'Ministry of Religious Affairs (RI)',
    greetingText: 'Assalamualaikum, selamat datang di Arooj Noorani Qaida.',
    ttsSupported: true,
  },
  {
    id: 'tr',
    name: 'Turkish',
    nativeName: 'Türkçe',
    region: 'Turkey & diaspora',
    editionId: 'tr.diyanet',
    translatorName: 'Diyanet İşleri Başkanlığı',
    greetingText: 'Selamün aleyküm, Arooj Noorani Qaida uygulamasına hoş geldiniz.',
    ttsSupported: true,
  },
  {
    id: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    region: 'Bangladesh & India',
    editionId: 'bn.bengali',
    translatorName: 'Muhiuddin Khan',
    greetingText: 'আসসালামু আলাইকুম, আরুজ নূরানী কায়দায় স্বাগতম।',
    ttsSupported: true,
  },
  {
    id: 'ms',
    name: 'Malay',
    nativeName: 'Bahasa Melayu',
    region: 'Malaysia, Brunei & Singapore',
    editionId: 'ms.basmeih',
    translatorName: 'Abdullah Muhammad Basmeih',
    greetingText: 'Assalamualaikum, selamat datang ke Arooj Noorani Qaida.',
    ttsSupported: true,
  },
  {
    id: 'fr',
    name: 'French',
    nativeName: 'Français',
    region: 'France, West & North Africa',
    editionId: 'fr.hamidullah',
    translatorName: 'Muhammad Hamidullah',
    greetingText: 'Assalamou alaykoum, bienvenue sur Arooj Noorani Qaida.',
    ttsSupported: true,
  },
  {
    id: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    region: 'Spain & Latin America',
    editionId: 'es.cortes',
    translatorName: 'Julio Cortés',
    greetingText: 'As-salamu alaykum, bienvenido a Arooj Noorani Qaida.',
    ttsSupported: true,
  },
  {
    id: 'fa',
    name: 'Persian (Farsi)',
    nativeName: 'فارسی',
    region: 'Iran, Afghanistan & Tajikistan',
    editionId: 'fa.makarem',
    translatorName: 'Naser Makarem Shirazi',
    greetingText: 'سلام علیکم، به عروج نورانی قاعده خوش آمدید.',
    ttsSupported: false,
    rtl: true,
  },
  {
    id: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    region: 'India',
    editionId: 'hi.hindi',
    translatorName: 'Suhel Farooq Khan & Saifur Rahman Nadwi',
    greetingText: 'अस्सलामु अलैकुम, अरूज नूरानी क़ायदा में आपका स्वागत है।',
    ttsSupported: true,
  },
  {
    id: 'ru',
    name: 'Russian',
    nativeName: 'Русский',
    region: 'Russia & Central Asia',
    editionId: 'ru.kuliev',
    translatorName: 'Elmir Kuliev',
    greetingText: 'Ассаляму алейкум, добро пожаловать в Арудж Нурани Каида.',
    ttsSupported: true,
  },
  {
    id: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    region: 'Germany, Austria & Switzerland',
    editionId: 'de.aburida',
    translatorName: 'Abu Rida Muhammad ibn Ahmad',
    greetingText: 'Assalamu alaykum, willkommen bei Arooj Noorani Qaida.',
    ttsSupported: true,
  },
];

export interface DeviceEditionMeta {
  id: DeviceEdition;
  label: string;
  shortLabel: string;
  subtitle: string;
  urlParam: string;
}

export const DEVICE_EDITIONS: DeviceEditionMeta[] = [
  {
    id: 'auto',
    label: 'Auto-Detect Device',
    shortLabel: 'Auto',
    subtitle: 'Adapts cleanly to phone, tablet, or desktop width',
    urlParam: '',
  },
  {
    id: 'web',
    label: 'Web Desktop Edition',
    shortLabel: 'Web',
    subtitle: 'Full editorial top bar and wide desktop workspace',
    urlParam: '?edition=web',
  },
  {
    id: 'phone',
    label: 'Android Phone Edition',
    shortLabel: 'Phone',
    subtitle: 'Thumb-friendly fixed bottom navigation and large tap targets',
    urlParam: '?edition=phone',
  },
  {
    id: 'tablet',
    label: 'Android Tablet Edition',
    shortLabel: 'Tablet',
    subtitle: 'Split-pane left navigation rail built for parent-child study',
    urlParam: '?edition=tablet',
  },
  {
    id: 'tv',
    label: 'Android TV Edition',
    shortLabel: 'TV',
    subtitle: '10-foot lean-back screen with Arrow-key / D-pad remote focus',
    urlParam: '?edition=tv',
  },
];

export const DEFAULT_EN_EDITION: EnglishTranslationId = 'en.asad';
export const DEFAULT_UR_EDITION: UrduTranslationId = 'ur.jalandhry';
export const DEFAULT_PRAYER_METHOD = 1;
export const DEFAULT_ASR_SCHOOL: AsrSchoolId = 'hanafi';
export const DEFAULT_WORLD_LANGUAGE: WorldLanguageId = 'none';

export function getEnglishTranslationLabel(id?: string): string {
  return ENGLISH_TRANSLATIONS.find((t) => t.id === id)?.name ?? 'Muhammad Asad';
}

export function getUrduTranslationLabel(id?: string): string {
  return URDU_TRANSLATIONS.find((t) => t.id === id)?.name ?? 'Fateh Muhammad Jalandhry';
}

export function getPrayerMethodLabel(id?: number): string {
  return PRAYER_METHODS.find((m) => m.id === id)?.name ?? 'University of Islamic Sciences, Karachi';
}

export function getAsrSchoolLabel(id?: string): string {
  return ASR_SCHOOLS.find((s) => s.id === id)?.shortLabel ?? 'Hanafi';
}

export function getWorldLanguageOption(id?: WorldLanguageId): WorldLanguageOption {
  return WORLD_LANGUAGES.find((w) => w.id === id) ?? WORLD_LANGUAGES[0];
}
