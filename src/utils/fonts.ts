import type { ArabicFontId, DisplaySettings, UiFontId, UrduFontId } from '../types';

export interface FontOption<T extends string> {
  id: T;
  label: string;
  description: string;
  cssFamily: string;
  sample: string;
}

export const ARABIC_FONT_OPTIONS: FontOption<ArabicFontId>[] = [
  {
    id: 'amiri-quran',
    label: 'Amiri Quran',
    description: 'Classic Mushaf Quranic calligraphy',
    cssFamily: "'Amiri Quran', 'Scheherazade New', serif",
    sample: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
  },
  {
    id: 'scheherazade',
    label: 'Scheherazade New',
    description: 'Clear tall vowels for young learners',
    cssFamily: "'Scheherazade New', 'Amiri Quran', serif",
    sample: 'الْحَمْدُ لِلّٰهِ رَبِّ الْعَالَمِينَ',
  },
  {
    id: 'noto-naskh',
    label: 'Noto Naskh Arabic',
    description: 'Crisp balanced modern Naskh',
    cssFamily: "'Noto Naskh Arabic', 'Scheherazade New', serif",
    sample: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
  },
  {
    id: 'amiri',
    label: 'Amiri Naskh',
    description: 'Traditional printed book elegance',
    cssFamily: "'Amiri', 'Scheherazade New', serif",
    sample: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
  },
  {
    id: 'lateef',
    label: 'Lateef',
    description: 'Wide airy strokes inspired by South Asia',
    cssFamily: "'Lateef', 'Scheherazade New', serif",
    sample: 'رَبِّ زِدْنِي عِلْمًا',
  },
  {
    id: 'harmattan',
    label: 'Harmattan',
    description: 'Friendly rounded shapes for kids',
    cssFamily: "'Harmattan', 'Noto Naskh Arabic', sans-serif",
    sample: 'اقْرَأْ بِاسْمِ رَبِّكَ',
  },
];

export const URDU_FONT_OPTIONS: FontOption<UrduFontId>[] = [
  {
    id: 'noto-nastaliq',
    label: 'Noto Nastaliq Urdu',
    description: 'Authentic sloping Nastaliq script',
    cssFamily: "'Noto Nastaliq Urdu', 'Jameel Noori Nastaleeq', serif",
    sample: 'عروج نورانی قاعدہ — بچوں کے لیے',
  },
  {
    id: 'gulzar',
    label: 'Gulzar',
    description: 'Refined calligraphic Nastaliq',
    cssFamily: "'Gulzar', 'Noto Nastaliq Urdu', serif",
    sample: 'بآسانی قرآن پاک پڑھنا سیکھیں',
  },
  {
    id: 'noto-naskh-ur',
    label: 'Noto Naskh (Urdu)',
    description: 'Simple horizontal script for beginners',
    cssFamily: "'Noto Naskh Arabic', 'Noto Nastaliq Urdu', serif",
    sample: 'ہر لفظ کو آہستہ اور صاف پڑھیں',
  },
];

export const UI_FONT_OPTIONS: (FontOption<UiFontId> & { displayCssFamily: string })[] = [
  {
    id: 'editorial',
    label: 'Fraunces & Jakarta',
    description: 'Warm sanctuary serif headlines + clean UI',
    cssFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    displayCssFamily: "'Fraunces', Georgia, serif",
    sample: 'Learn Quran with calm clarity',
  },
  {
    id: 'literata',
    label: 'Literata Book',
    description: 'Comfortable literary serif for reading',
    cssFamily: "'Literata', Georgia, serif",
    displayCssFamily: "'Literata', Georgia, serif",
    sample: 'Learn Quran with calm clarity',
  },
  {
    id: 'nunito',
    label: 'Nunito Rounded',
    description: 'Soft friendly rounded letters for kids',
    cssFamily: "'Nunito', system-ui, sans-serif",
    displayCssFamily: "'Nunito', system-ui, sans-serif",
    sample: 'Learn Quran with calm clarity',
  },
];

export function applyFontsToDOM(display: DisplaySettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const arabic =
    ARABIC_FONT_OPTIONS.find((f) => f.id === display.arabicFont) ?? ARABIC_FONT_OPTIONS[0];
  const urdu =
    URDU_FONT_OPTIONS.find((f) => f.id === display.urduFont) ?? URDU_FONT_OPTIONS[0];
  const ui =
    UI_FONT_OPTIONS.find((f) => f.id === display.uiFont) ?? UI_FONT_OPTIONS[0];

  root.style.setProperty('--font-arabic-choice', arabic.cssFamily);
  root.style.setProperty('--font-urdu-choice', urdu.cssFamily);
  root.style.setProperty('--font-ui-choice', ui.cssFamily);
  root.style.setProperty('--font-display-choice', ui.displayCssFamily);
}
