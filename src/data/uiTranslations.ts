import type { LanguageCode } from '../types';

export const APP_LANGUAGE_OPTIONS: {
  code: LanguageCode;
  nativeLabel: string;
  shortLabel: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
}[] = [
  { code: 'en', nativeLabel: 'English', shortLabel: 'EN', englishName: 'English', dir: 'ltr' },
  { code: 'ar', nativeLabel: 'العربية', shortLabel: 'ع', englishName: 'Arabic', dir: 'rtl' },
  { code: 'ur', nativeLabel: 'اردو', shortLabel: 'اردو', englishName: 'Urdu', dir: 'rtl' },
];

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === 'ar' || lang === 'ur';
}

export function getUiFontClass(lang: LanguageCode): string {
  if (lang === 'ur') return 'font-urdu';
  if (lang === 'ar') return 'font-arabic';
  return '';
}

export interface UiCopy {
  appName: string;
  appShortName: string;
  nav: {
    home: string;
    quran: string;
    surahs: string;
    advance: string;
    progress: string;
    parents: string;
    settings: string;
    theme: string;
    switchTheme: string;
    light: string;
    dark: string;
    language: string;
    backToWeb: string;
    tabletEdition: string;
    phoneEdition: string;
    tvEdition: string;
    tvHint: string;
    qaidaBookPdf: string;
    aboutIcons: string;
    footerTagline: string;
    offlineBanner: string;
    dismiss: string;
    timeLimitMsg: (name: string, minutes: number) => string;
  };
  cover: {
    editionLine: (isOnline: boolean) => string;
    listenBismillah: string;
    playingBismillah: string;
    englishTitle: string;
    subtitle: string;
    openLessons: string;
    continueLesson: (num: string) => string;
    previewBook: string;
    advanceUnlocked: string;
    preparedFor: string;
    lessonsProgress: (count: number, pct: number) => string;
    lightMode: string;
    darkMode: string;
    switchToLight: string;
    switchToDark: string;
    homeNavLabel: string;
    languageLabel: string;
  };
  lessonsPage: {
    kicker: (isOnline: boolean) => string;
    heroTitle: string;
    heroDesc: (name: string) => string;
    addChild: string;
    childNamePlaceholder: string;
    add: string;
    cancel: string;
    continueLesson: (num: string) => string;
    openQaidaBook: string;
    savedSpot: (name: string, lessonTitle: string) => string;
    listenLive: string;
    voicePreviewHint: string;
    overallMastery: string;
    itemsOf: (done: number, total: number) => string;
    starsEarned: string;
    starsHint: string;
    todaysGoal: string;
    goalReached: string;
    itemsToday: string;
    currentStreak: string;
    dayLabel: (days: number) => string;
    streakHint: string;
    advanceTitleUnlocked: string;
    advanceTitleLocked: string;
    advanceBadgeEarly: string;
    advanceBadgeDone: string;
    advanceBadgePct: (pct: number) => string;
    advanceDescUnlocked: string;
    advanceDescLocked: (done: number, total: number) => string;
    openAdvance: string;
    previewUnlock: string;
    curriculumTitle: string;
    curriculumSubtitle: string;
    filters: {
      all: string;
      foundations: string;
      vowels: string;
      joining: string;
      rules: string;
    };
    lessonLabel: (num: string) => string;
    locked: string;
    itemsCount: (count: number) => string;
    completed: string;
    progress: string;
  };
}

export const UI_COPY: Record<LanguageCode, UiCopy> = {
  en: {
    appName: 'Arooj Noorani Qaida',
    appShortName: 'Arooj Qaida',
    nav: {
      home: 'Lessons',
      quran: 'Full Quran',
      surahs: 'Surahs',
      advance: 'Advance',
      progress: 'Progress',
      parents: 'Parents',
      settings: 'Settings',
      theme: 'Theme',
      switchTheme: 'Switch Theme',
      light: 'Light',
      dark: 'Dark',
      language: 'Language',
      backToWeb: 'Back to Web layout',
      tabletEdition: 'Tablet Edition',
      phoneEdition: 'Android Phone',
      tvEdition: 'Android TV Lean-Back Edition · Zero API keys · Offline ready',
      tvHint: 'Android TV · Use Arrow keys & OK/Enter remote',
      qaidaBookPdf: 'Qaida Book (PDF)',
      aboutIcons: 'About & Icons',
      footerTagline: 'Arooj Noorani Qaida · Arabic, Urdu, English & World Languages',
      offlineBanner: 'Offline Mode — Lessons & saved progress active',
      dismiss: 'Dismiss',
      timeLimitMsg: (name, minutes) =>
        `Great effort today, ${name}! You reached your daily reading reminder (${minutes} min). Take a short break!`,
    },
    cover: {
      editionLine: (isOnline) =>
        `Illuminated Sanctuary Edition · ${isOnline ? 'Voice Ready' : 'Offline Ready'}`,
      listenBismillah: 'Listen · Bismillah',
      playingBismillah: 'Playing Bismillah...',
      englishTitle: 'Arooj Noorani Qaida',
      subtitle:
        'A modern trilingual Tajweedi primer for children — Arabic, Urdu & English with real Qari recitation and color-coded pronunciation guides.',
      openLessons: 'Open Lessons',
      continueLesson: (num) => `Continue Lesson ${num}`,
      previewBook: 'Preview Printed Book',
      advanceUnlocked: 'Advance Quran Unlocked',
      preparedFor: 'Prepared for:',
      lessonsProgress: (count, pct) => `${count} Lessons · ${pct}% Complete`,
      lightMode: 'Light',
      darkMode: 'Dark',
      switchToLight: 'Switch to light theme',
      switchToDark: 'Switch to dark theme',
      homeNavLabel: 'Home Navigation',
      languageLabel: 'App language',
    },
    lessonsPage: {
      kicker: (isOnline) => `Arooj Noorani Qaida · ${isOnline ? 'Voice ready' : 'Offline mode active'}`,
      heroTitle: 'Learn to read the Quran with voice and Tajweed',
      heroDesc: (name) =>
        `Welcome back, ${name}. Practice all 17 lessons from the colorful Tajweedi Noorani Qaida in Arabic, Urdu, and English with built-in voice playback and live pronunciation practice—working seamlessly offline with no login required.`,
      addChild: 'Add child',
      childNamePlaceholder: 'Child name',
      add: 'Add',
      cancel: 'Cancel',
      continueLesson: (num) => `Continue Lesson ${num}`,
      openQaidaBook: 'Open Qaida Book',
      savedSpot: (name, lessonTitle) => `Saved spot for ${name}: ${lessonTitle}`,
      listenLive: 'Listen live',
      voicePreviewHint: 'Try natural voice preview (saved offline automatically):',
      overallMastery: 'Overall mastery',
      itemsOf: (done, total) => `${done} of ${total} items`,
      starsEarned: 'Stars earned',
      starsHint: 'Voice & quiz rewards',
      todaysGoal: "Today's goal",
      goalReached: 'Goal reached',
      itemsToday: 'Items practiced today',
      currentStreak: 'Current streak',
      dayLabel: (days) => `${days} ${days === 1 ? 'day' : 'days'}`,
      streakHint: 'Consistent daily practice',
      advanceTitleUnlocked: 'Advance Quran Sanctuary Unlocked',
      advanceTitleLocked: 'Advance Level · Full Quran Sanctuary',
      advanceBadgeEarly: 'Parent early unlock',
      advanceBadgeDone: '100% Qaida complete',
      advanceBadgePct: (pct) => `${pct}% toward auto-unlock`,
      advanceDescUnlocked:
        'Continue with 5 verified Quran reciters, continuous ayah playback with Hifz repeat, Juz Amma memorization tracker, and Tajweed & Waqf guide.',
      advanceDescLocked: (done, total) =>
        `Complete all ${total} Noorani Qaida lessons (${done}/${total} done) to automatically unlock 5 real Quran reciters, Juz Amma Hifz tracking, and Tajweed mastery guides.`,
      openAdvance: 'Open Advance Sanctuary',
      previewUnlock: 'Preview Unlock',
      curriculumTitle: 'Noorani Qaida Lessons',
      curriculumSubtitle: 'Follow Takhti 01 through 17 step by step, just like the printed colorful Qaida.',
      filters: {
        all: 'All (17)',
        foundations: 'Letters (1–5)',
        vowels: 'Vowels (6–9)',
        joining: 'Sukoon & Shaddah',
        rules: 'Final Rules',
      },
      lessonLabel: (num) => `Lesson ${num}`,
      locked: 'Locked',
      itemsCount: (count) => `${count} items`,
      completed: 'Completed',
      progress: 'Progress',
    },
  },
  ar: {
    appName: 'عروج القاعدة النورانية',
    appShortName: 'عروج القاعدة',
    nav: {
      home: 'الدروس',
      quran: 'القرآن الكامل',
      surahs: 'السور',
      advance: 'المتقدم',
      progress: 'التقدم',
      parents: 'الوالدان',
      settings: 'الإعدادات',
      theme: 'المظهر',
      switchTheme: 'تبديل المظهر',
      light: 'فاتح',
      dark: 'داكن',
      language: 'اللغة',
      backToWeb: 'العودة إلى عرض الويب',
      tabletEdition: 'نسخة الجهاز اللوحي',
      phoneEdition: 'هاتف أندرويد',
      tvEdition: 'نسخة تلفاز أندرويد · بدون مفاتيح API · يعمل دون إنترنت',
      tvHint: 'تلفاز أندرويد · استخدم الأسهم وزر الموافقة',
      qaidaBookPdf: 'كتاب القاعدة (PDF)',
      aboutIcons: 'حول التطبيق والأيقونات',
      footerTagline: 'عروج القاعدة النورانية · العربية والأردية والإنجليزية ولغات العالم',
      offlineBanner: 'وضع عدم الاتصال — الدروس والتقدم المحفوظ متاحان',
      dismiss: 'إغلاق',
      timeLimitMsg: (name, minutes) =>
        `أحسنت اليوم يا ${name}! لقد وصلت إلى تذكير القراءة اليومي (${minutes} دقيقة). خذ استراحة قصيرة!`,
    },
    cover: {
      editionLine: (isOnline) =>
        `النسخة المضيئة · ${isOnline ? 'الصوت جاهز' : 'جاهز دون إنترنت'}`,
      listenBismillah: 'استمع · بسم الله',
      playingBismillah: 'جارٍ تشغيل البسملة...',
      englishTitle: 'عروج القاعدة النورانية',
      subtitle:
        'كتاب تجويدي حديث للأطفال بثلاث لغات — العربية والأردية والإنجليزية مع تلاوة حقيقية لقرّاء متقنين وأدلة نطق ملونة.',
      openLessons: 'افتح الدروس',
      continueLesson: (num) => `تابع الدرس ${num}`,
      previewBook: 'معاينة الكتاب المطبوع',
      advanceUnlocked: 'قسم القرآن المتقدم مفتوح',
      preparedFor: 'مُعَدّ لِـ:',
      lessonsProgress: (count, pct) => `${count} درساً · ${pct}% مكتمل`,
      lightMode: 'فاتح',
      darkMode: 'داكن',
      switchToLight: 'التبديل إلى المظهر الفاتح',
      switchToDark: 'التبديل إلى المظهر الداكن',
      homeNavLabel: 'التنقل الرئيسي',
      languageLabel: 'لغة التطبيق',
    },
    lessonsPage: {
      kicker: (isOnline) =>
        `عروج القاعدة النورانية · ${isOnline ? 'الصوت جاهز' : 'وضع عدم الاتصال'}`,
      heroTitle: 'تعلّم قراءة القرآن الكريم بالصوت والتجويد',
      heroDesc: (name) =>
        `مرحباً بعودتك يا ${name}. تدرّب على جميع الدروس الـ ١٧ من القاعدة النورانية الملونة بالتجويد بالعربية والأردية والإنجليزية مع الصوت المدمج والتدريب على النطق — يعمل دون إنترنت وبدون تسجيل دخول.`,
      addChild: 'إضافة طفل',
      childNamePlaceholder: 'اسم الطفل',
      add: 'إضافة',
      cancel: 'إلغاء',
      continueLesson: (num) => `تابع الدرس ${num}`,
      openQaidaBook: 'افتح كتاب القاعدة',
      savedSpot: (name, lessonTitle) => `الموضع المحفوظ لِـ ${name}: ${lessonTitle}`,
      listenLive: 'استمع مباشرة',
      voicePreviewHint: 'جرّب معاينة الصوت الطبيعي (تُحفظ تلقائياً دون إنترنت):',
      overallMastery: 'الإتقان الكلي',
      itemsOf: (done, total) => `${done} من ${total} عنصر`,
      starsEarned: 'النجوم المكتسبة',
      starsHint: 'مكافآت الصوت والاختبار',
      todaysGoal: 'هدف اليوم',
      goalReached: 'تحقق الهدف',
      itemsToday: 'العناصر المتدرب عليها اليوم',
      currentStreak: 'المواظبة الحالية',
      dayLabel: (days) => (days === 1 ? 'يوم واحد' : `${days} أيام`),
      streakHint: 'ممارسة يومية مستمرة',
      advanceTitleUnlocked: 'تم فتح قسم القرآن المتقدم',
      advanceTitleLocked: 'المستوى المتقدم · واحة القرآن الكريم',
      advanceBadgeEarly: 'فتح مبكر من الوالدين',
      advanceBadgeDone: 'اكتملت القاعدة ١٠٠٪',
      advanceBadgePct: (pct) => `${pct}% للفتح التلقائي`,
      advanceDescUnlocked:
        'واصل مع ٥ قرّاء موثقين، وتلاوة متصلة مع تكرار الحفظ، ومتابعة حفظ جزء عمّ، ودليل التجويد والوقف.',
      advanceDescLocked: (done, total) =>
        `أكمل جميع دروس القاعدة النورانية (${done}/${total} مكتمل) لفتح ٥ قرّاء حقيقيين ومتابعة حفظ جزء عمّ ودليل التجويد تلقائياً.`,
      openAdvance: 'افتح المستوى المتقدم',
      previewUnlock: 'معاينة الفتح',
      curriculumTitle: 'دروس القاعدة النورانية',
      curriculumSubtitle: 'تابع التختي ١ إلى ١٧ خطوة بخطوة كما في القاعدة الملونة المطبوعة.',
      filters: {
        all: 'الكل (١٧)',
        foundations: 'الحروف (١–٥)',
        vowels: 'الحركات (٦–٩)',
        joining: 'السكون والشدة',
        rules: 'القواعد الأخيرة',
      },
      lessonLabel: (num) => `الدرس ${num}`,
      locked: 'مقفل',
      itemsCount: (count) => `${count} عنصر`,
      completed: 'مكتمل',
      progress: 'التقدم',
    },
  },
  ur: {
    appName: 'عروج نورانی قاعدہ',
    appShortName: 'عروج قاعدہ',
    nav: {
      home: 'اسباق',
      quran: 'مکمل قرآن',
      surahs: 'سورتیں',
      advance: 'اعلیٰ سطح',
      progress: 'پیش رفت',
      parents: 'والدین',
      settings: 'ترتیبات',
      theme: 'تھیم',
      switchTheme: 'تھیم تبدیل کریں',
      light: 'روشن',
      dark: 'تاریک',
      language: 'زبان',
      backToWeb: 'ویب لے آؤٹ پر واپس جائیں',
      tabletEdition: 'ٹیبلیٹ ایڈیشن',
      phoneEdition: 'اینڈرائیڈ فون',
      tvEdition: 'اینڈرائیڈ ٹی وی ایڈیشن · بغیر API کلید · آف لائن تیار',
      tvHint: 'اینڈرائیڈ ٹی وی · تیر کے بٹن اور OK/Enter استعمال کریں',
      qaidaBookPdf: 'قاعدہ کتاب (PDF)',
      aboutIcons: 'تعارف اور آئیکونز',
      footerTagline: 'عروج نورانی قاعدہ · عربی، اردو، انگریزی اور عالمی زبانیں',
      offlineBanner: 'آف لائن موڈ — اسباق اور محفوظ پیش رفت دستیاب ہیں',
      dismiss: 'بند کریں',
      timeLimitMsg: (name, minutes) =>
        `شاباش ${name}! آج کی مطالعہ کی یاد دہانی (${minutes} منٹ) پوری ہو گئی۔ تھوڑا آرام کریں!`,
    },
    cover: {
      editionLine: (isOnline) =>
        `منور ایڈیشن · ${isOnline ? 'آواز تیار' : 'آف لائن تیار'}`,
      listenBismillah: 'سنیں · بسم اللہ',
      playingBismillah: 'بسم اللہ چل رہی ہے...',
      englishTitle: 'عروج نورانی قاعدہ',
      subtitle:
        'بچوں کے لیے عربی، اردو اور انگریزی میں رنگین تجویدی نورانی قاعدہ — اصل قاری کی تلاوت اور آسان تلفظ کی رہنمائی کے ساتھ۔',
      openLessons: 'اسباق کھولیں',
      continueLesson: (num) => `سبق ${num} جاری رکھیں`,
      previewBook: 'چھپی ہوئی کتاب دیکھیں',
      advanceUnlocked: 'اعلیٰ قرآن سیکشن کھل گیا',
      preparedFor: 'تیار کردہ برائے:',
      lessonsProgress: (count, pct) => `${count} اسباق · ${pct}% مکمل`,
      lightMode: 'روشن',
      darkMode: 'تاریک',
      switchToLight: 'روشن تھیم پر جائیں',
      switchToDark: 'تاریک تھیم پر جائیں',
      homeNavLabel: 'مرکزی نیویگیشن',
      languageLabel: 'ایپ کی زبان',
    },
    lessonsPage: {
      kicker: (isOnline) =>
        `عروج نورانی قاعدہ · ${isOnline ? 'آواز تیار' : 'آف لائن موڈ فعال'}`,
      heroTitle: 'آواز اور تجوید کے ساتھ قرآن پڑھنا سیکھیں',
      heroDesc: (name) =>
        `خوش آمدید ${name}۔ رنگین تجویدی نورانی قاعدہ کے تمام 17 اسباق کی مشق عربی، اردو اور انگریزی آواز اور تلفظ کی رہنمائی کے ساتھ کریں — بغیر لاگ ان اور انٹرنیٹ کے بغیر بھی۔`,
      addChild: 'بچہ شامل کریں',
      childNamePlaceholder: 'بچے کا نام',
      add: 'شامل کریں',
      cancel: 'منسوخ',
      continueLesson: (num) => `سبق ${num} جاری رکھیں`,
      openQaidaBook: 'قاعدہ کتاب کھولیں',
      savedSpot: (name, lessonTitle) => `${name} کا محفوظ مقام: ${lessonTitle}`,
      listenLive: 'براہِ راست سنیں',
      voicePreviewHint: 'قدرتی آواز کا نمونہ سنیں (خود بخود آف لائن محفوظ ہوتی ہے):',
      overallMastery: 'مجموعی مہارت',
      itemsOf: (done, total) => `${total} میں سے ${done} حروف`,
      starsEarned: 'حاصل کردہ ستارے',
      starsHint: 'آواز اور کوئز انعامات',
      todaysGoal: 'آج کا ہدف',
      goalReached: 'ہدف مکمل',
      itemsToday: 'آج مشق کیے گئے حروف',
      currentStreak: 'مسلسل دن',
      dayLabel: (days) => `${days} دن`,
      streakHint: 'باقاعدہ روزانہ مشق',
      advanceTitleUnlocked: 'اعلیٰ قرآن سیکشن کھل گیا',
      advanceTitleLocked: 'اعلیٰ سطح · مکمل قرآن سیکشن',
      advanceBadgeEarly: 'والدین کی اجازت سے کھلا',
      advanceBadgeDone: 'قاعدہ 100% مکمل',
      advanceBadgePct: (pct) => `خودکار ان لاک تک ${pct}%`,
      advanceDescUnlocked:
        '5 مستند قاریوں کی تلاوت، حفظ کے لیے آیات کا تکرار، پارہ عمّ کا ٹریکر اور تجوید و وقف کی رہنمائی کے ساتھ آگے بڑھیں۔',
      advanceDescLocked: (done, total) =>
        `تمام ${total} نورانی قاعدہ اسباق مکمل کریں (${done}/${total} مکمل) تاکہ 5 مستند قاری، پارہ عمّ حفظ ٹریکر اور تجوید گائیڈ خود بخود کھل جائیں۔`,
      openAdvance: 'اعلیٰ سیکشن کھولیں',
      previewUnlock: 'پیش نظارہ دیکھیں',
      curriculumTitle: 'نورانی قاعدہ کے اسباق',
      curriculumSubtitle: 'چھپے ہوئے رنگین قاعدے کی طرح تختی 1 سے 17 تک قدم بہ قدم سیکھیں۔',
      filters: {
        all: 'سب (17)',
        foundations: 'حروف (1–5)',
        vowels: 'حرکات (6–9)',
        joining: 'سکون اور تشدید',
        rules: 'آخری قواعد',
      },
      lessonLabel: (num) => `سبق ${num}`,
      locked: 'مقفل',
      itemsCount: (count) => `${count} اشیاء`,
      completed: 'مکمل',
      progress: 'پیش رفت',
    },
  },
};
