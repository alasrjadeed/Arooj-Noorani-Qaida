/**
 * Advance Level curriculum data unlocked after completing all 17 Noorani Qaida lessons.
 * Works 100% offline with zero API keys.
 */
export interface TajweedMasteryRule {
  id: string;
  titleEn: string;
  titleAr: string;
  titleUr: string;
  summaryEn: string;
  summaryUr: string;
  exampleAr: string;
  exampleNote: string;
  colorClass: string;
}

export const TAJWEED_MASTERY_RULES: TajweedMasteryRule[] = [
  {
    id: 'izhar',
    titleEn: 'Izhar Halqi (Clear Reading)',
    titleAr: 'إظهار حلقي',
    titleUr: 'اظہارِ حلقی',
    summaryEn: 'When Noon Sakinah or Tanween is followed by a throat letter (ء ه ع ح غ خ), pronounce the N sound clearly with no nasal hold.',
    summaryUr: 'نون ساکن یا تنوین کے بعد حروفِ حلقی (ء ه ع ح غ خ) آئیں تو غنہ کے بغیر صاف پڑھیں۔',
    exampleAr: 'مِنْ خَوْفٍ · عَذَابٌ أَلِيمٌ',
    exampleNote: 'Read clearly without holding in the nose.',
    colorClass: 'text-[#8A3052] dark:text-[#DE7D9E]',
  },
  {
    id: 'idgham',
    titleEn: 'Idgham (Merging — Yarmaloon)',
    titleAr: 'إدغام',
    titleUr: 'ادغام (یرملون)',
    summaryEn: 'After Noon Sakinah or Tanween, merge into ي ن م و with 2 counts of nasal Ghunnah. Merge into ل and ر cleanly without Ghunnah.',
    summaryUr: 'نون ساکن یا تنوین کے بعد ی ن م و پر غنہ کے ساتھ ملائیں، اور ل، ر پر بغیر غنہ کے۔',
    exampleAr: 'فَمَنْ يَعْمَلْ · مِنْ رَبِّكَ',
    exampleNote: 'Notice how Noon blends smoothly into the next letter.',
    colorClass: 'text-[#1F6B54] dark:text-[#57B593]',
  },
  {
    id: 'iqlab',
    titleEn: 'Iqlab (Turning into Meem)',
    titleAr: 'إقلاب',
    titleUr: 'اقلاب',
    summaryEn: 'When Noon Sakinah or Tanween is followed by ب, turn the N sound softly into a nasal Meem for 2 counts.',
    summaryUr: 'نون ساکن یا تنوین کے بعد ب آئے تو نون کو میم سے بدل کر غنہ کے ساتھ پڑھیں۔',
    exampleAr: 'مِنْ بَعْدِ · سَمِيعٌ بَصِيرٌ',
    exampleNote: 'Lips touch lightly without pressing tight.',
    colorClass: 'text-[#1F5E85] dark:text-[#66AEDB]',
  },
  {
    id: 'ikhfa',
    titleEn: 'Ikhfa (Soft Nasal Hiding)',
    titleAr: 'إخفاء حقيقي',
    titleUr: 'اخفاءِ حقیقی',
    summaryEn: 'Before the remaining 15 letters, soften the Noon sound lightly inside the nose for 2 counts.',
    summaryUr: 'باقی ۱۵ حروف سے پہلے نون کی آواز ناک میں ۲ حرکت تک ہلکی چھپا کر پڑھیں۔',
    exampleAr: 'مِنْ شَرِّ · كُنْتُمْ',
    exampleNote: 'Prepare the tongue for the next letter while holding Ghunnah.',
    colorClass: 'text-[#9E7428] dark:text-[#D2AB5D]',
  },
  {
    id: 'meem',
    titleEn: 'Meem Sakinah Rules',
    titleAr: 'أحكام الميم الساكنة',
    titleUr: 'میم ساکن کے قواعد',
    summaryEn: 'Before م or ب, hold soft Ghunnah for 2 counts (Idgham Shafawi / Ikhfa Shafawi). Before all other letters, read clearly.',
    summaryUr: 'میم ساکن کے بعد م یا ب آئے تو غنہ کریں، باقی تمام حروف پر صاف پڑھیں۔',
    exampleAr: 'تَرْمِيهِمْ بِحِجَارَةٍ · لَهُمْ مَا يَشَاءُونَ',
    exampleNote: 'Keep lips relaxed and natural.',
    colorClass: 'text-[#1F5E85] dark:text-[#66AEDB]',
  },
  {
    id: 'madd',
    titleEn: 'Madd (Stretching Vowels)',
    titleAr: 'أحكام المد',
    titleUr: 'مد کے قواعد',
    summaryEn: 'Natural Madd stretches 2 counts. Before a Hamza stretch 4 counts. Before a Shaddah (like الضَّالِّينَ) stretch 6 counts.',
    summaryUr: 'مد اصلی ۲ حرکت، ہمزہ پر ۴ حرکت، اور تشدید یا سکون لازم پر ۶ حرکت کھینچیں۔',
    exampleAr: 'قَالَ · جَاءَ · وَلَا الضَّالِّينَ',
    exampleNote: 'Count calmly with your fingers while learning.',
    colorClass: 'text-[#A86415] dark:text-[#E2A252]',
  },
];

export const WAQF_SIGNS: { symbol: string; nameEn: string; nameUr: string; meaning: string }[] = [
  { symbol: 'مـ', nameEn: 'Waqf Lazim', nameUr: 'وقف لازم', meaning: 'Must stop here so the meaning stays clear.' },
  { symbol: 'ط', nameEn: 'Waqf Mutlaq', nameUr: 'وقف مطلق', meaning: 'Good place to pause and take a breath.' },
  { symbol: 'ج', nameEn: 'Waqf Jaiz', nameUr: 'وقف جائز', meaning: 'You may stop or continue smoothly.' },
  { symbol: 'لا', nameEn: 'La Waqf', nameUr: 'لا وقف', meaning: 'Better not to stop here; continue reading.' },
  { symbol: 'س', nameEn: 'Saktah', nameUr: 'سکتہ', meaning: 'Brief silent pause without taking a breath.' },
  { symbol: '۝', nameEn: 'End of Ayah', nameUr: 'آیت کا اختتام', meaning: 'Stop smoothly and read the last letter with Sukoon.' },
];

export const HIFZ_SURAH_NUMBERS = [
  1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 99, 98, 97, 96, 95,
  94, 93,
];
