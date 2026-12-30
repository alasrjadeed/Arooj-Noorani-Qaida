import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Palette,
  Printer,
  Volume2,
  X,
} from 'lucide-react';
import {
  QAIDA_LESSONS,
  TOTAL_QAIDA_TILES,
  getTajweedColorClass,
} from '../data/qaidaLessons';
import { getQariClipForId } from '../data/qariAudio';
import type { ChildProfile, DisplaySettings, ParentalSettings, QaidaTile } from '../types';
import { speakTileArabic } from '../utils/voiceEngine';
import { BrandLogo } from './BrandLogo';

interface PdfBookModalProps {
  open: boolean;
  onClose: () => void;
  profile: ChildProfile;
  parental: ParentalSettings;
  display: DisplaySettings;
}

const TOTAL_PAGES = 2 + QAIDA_LESSONS.length + 1; // Cover + Contents + 17 Takhtis + Khatimah Certificate

export const PdfBookModal: React.FC<PdfBookModalProps> = ({
  open,
  onClose,
  profile,
  parental,
}) => {
  const [pageIndex, setPageIndex] = useState(0);
  const [colorEdition, setColorEdition] = useState(true);
  const [showOriginalScan, setShowOriginalScan] = useState(false);
  const [playingTileId, setPlayingTileId] = useState<string | null>(null);
  const [audioStatus, setAudioStatus] = useState('');

  if (!open) return null;

  const masteredCount = Object.values(profile.tileProgress).filter((t) => t.mastered).length;

  const handleTapTile = async (tile: QaidaTile) => {
    setPlayingTileId(tile.id);
    setAudioStatus(`Playing ${tile.englishName}...`);
    const res = await speakTileArabic(tile, parental.reciter, parental.speechRate, {
      offlineOnly: parental.offlineOnlyAudio,
      onEnd: () => setPlayingTileId(null),
    });
    setPlayingTileId(null);
    setAudioStatus(res.message ?? '');
  };

  const handlePrintPdf = () => {
    setShowOriginalScan(false);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const renderPageContent = (idx: number) => {
    // Page 0: Completely Redesigned Architectural Cover
    if (idx === 0) {
      return (
        <div className="arooj-book-page relative rounded-2xl border-2 border-[#B68B3A] bg-[#1C1A17] text-[#F5EFE2] p-8 sm:p-14 min-h-[640px] flex flex-col items-center justify-between text-center overflow-hidden">
          {/* Subtle inner sanctuary frame */}
          <div className="pointer-events-none absolute inset-4 rounded-xl border border-[#C99D4A]/45" />
          <div className="pointer-events-none absolute inset-6 rounded-lg border border-[#C99D4A]/20" />

          <div className="relative z-10 space-y-2 pt-4">
            <p className="text-xs tracking-[0.26em] text-[#D2AB5D] uppercase">
              Illuminated Sanctuary Edition
            </p>
            <p className="font-arabic text-2xl text-[#E4DAC6]" dir="rtl">
              بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ
            </p>
          </div>

          <div className="relative z-10 flex flex-col items-center gap-6 my-6">
            <BrandLogo size={136} variant="dark" />
            <div className="space-y-2">
              <h1 className="font-quran text-5xl sm:text-6xl text-[#F5EFE2]" dir="rtl">
                عُرُوْج نُوْرَانِی قَاعِدَہ
              </h1>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#D2AB5D]">
                Arooj Noorani Qaida
              </p>
              <p className="text-sm text-[#CFC5B1] max-w-md mx-auto">
                A modern trilingual Tajweedi primer for children — Arabic, Urdu &amp; English with real Qari recitation and color-coded pronunciation guides.
              </p>
            </div>
          </div>

          <div className="relative z-10 w-full max-w-sm border-t border-[#C99D4A]/35 pt-4 flex items-center justify-between text-xs text-[#CFC5B1]">
            <span>Prepared for: <strong className="text-[#F5EFE2]">{profile.name}</strong></span>
            <span>17 Lessons · Complete Book</span>
          </div>
        </div>
      );
    }

    // Page 1: Editorial Table of Contents
    if (idx === 1) {
      return (
        <div className="arooj-book-page relative rounded-2xl border border-[#DFD5C2] bg-[#FBF8F1] text-[#1C1A17] p-8 sm:p-12 min-h-[640px] flex flex-col justify-between">
          <div>
            <div className="flex items-end justify-between border-b-2 border-[#B68B3A] pb-4">
              <div>
                <p className="text-xs text-[#9E7428] font-medium">Arooj Noorani Qaida · Page 2</p>
                <h2 className="font-display text-3xl font-semibold text-[#1C1A17]">
                  Table of Contents
                </h2>
              </div>
              <p className="font-arabic text-3xl text-[#1C1A17]" dir="rtl">فہرستِ اسباق</p>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2.5">
              {QAIDA_LESSONS.map((lesson, i) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setPageIndex(i + 2)}
                  className="text-left flex items-baseline justify-between gap-3 py-2 border-b border-dashed border-[#DFD5C2] hover:border-[#9E7428] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#9E7428] tabular-nums mr-2">
                      {lesson.number}
                    </span>
                    <span className="text-sm font-medium text-[#1C1A17]">
                      {lesson.titleEn}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-arabic text-base text-[#5C5449]" dir="rtl">
                      {lesson.titleAr.replace(/^تختی نمبر [۰-۹]+:\s*/, '')}
                    </span>
                    <span className="text-xs text-[#5C5449] tabular-nums">p.{i + 3}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Color Key Legend */}
          <div className="mt-8 rounded-xl bg-[#F5EFE2] border border-[#DFD5C2] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-semibold text-[#1C1A17]">Tajweed Color Guide:</span>
            <span className="text-[#1B6B4F] font-medium">● Heavy (Mufakhkham)</span>
            <span className="text-[#8C2D53] font-medium">● Throat (Halqiyah)</span>
            <span className="text-[#A66212] font-medium">● Echo (Qalqalah)</span>
            <span className="text-[#1F5E85] font-medium">● Nasal (Ghunnah)</span>
            <span className="text-[#5A3F8A] font-medium">● Stretch (Madd)</span>
          </div>
        </div>
      );
    }

    // Back Page: Khatimah Completion Certificate
    if (idx === TOTAL_PAGES - 1) {
      return (
        <div className="arooj-book-page relative rounded-2xl border-2 border-[#B68B3A] bg-[#F5EFE2] text-[#1C1A17] p-8 sm:p-14 min-h-[640px] flex flex-col items-center justify-between text-center">
          <div className="pointer-events-none absolute inset-4 rounded-xl border border-[#B68B3A]/55" />

          <div className="relative z-10 pt-6 space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-[#9E7428] font-medium">
              Certificate of Completion · Khatimah
            </p>
            <p className="font-quran text-5xl text-[#1C1A17]" dir="rtl">
              تَمَّتْ بِالْخَيْرِ
            </p>
          </div>

          <div className="relative z-10 space-y-5 my-8 max-w-lg">
            <BrandLogo size={96} variant="light" className="mx-auto" />
            <p className="text-sm text-[#5C5449]">
              This certifies that
            </p>
            <p className="font-display text-4xl font-semibold text-[#1C1A17] border-b border-[#B68B3A] pb-2">
              {profile.name}
            </p>
            <p className="text-sm text-[#5C5449] leading-relaxed">
              has progressed through the Illuminated Sanctuary Edition of <strong>Arooj Noorani Qaida</strong>, learning the Arabic alphabet, Harakaat, Maddah, Sukoon, Tashdeed, and Tajweed recitation with voice guidance.
            </p>
            <div className="flex items-center justify-center gap-8 pt-2 text-xs text-[#5C5449]">
              <div>
                <p className="font-display text-2xl font-semibold text-[#1F6B54] tabular-nums">
                  {masteredCount}/{TOTAL_QAIDA_TILES}
                </p>
                <p>Items Mastered</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#9E7428] tabular-nums">
                  {profile.stars}
                </p>
                <p>Stars Earned</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#1C1A17] tabular-nums">
                  {profile.streakDays}d
                </p>
                <p>Best Streak</p>
              </div>
            </div>
          </div>

          <p className="relative z-10 font-urdu text-lg text-[#5C5449]" dir="rtl">
            اے اللہ! اس علم کو نافع اور قرآن مجید کی محبت دل میں راسخ فرما۔ آمین
          </p>
        </div>
      );
    }

    // Lesson Pages (Pages 3 to 19 => Takhti 1 to 17)
    const lesson = QAIDA_LESSONS[idx - 2];
    const isLongWords = lesson.tiles.some((t) => t.arabic.length > 9);

    return (
      <div className="arooj-book-page relative rounded-2xl border border-[#DFD5C2] bg-[#FBF8F1] text-[#1C1A17] p-6 sm:p-10 min-h-[640px] flex flex-col justify-between">
        <div>
          {/* Architectural Header Ribbon */}
          <div className="rounded-xl bg-[#1C1A17] text-[#F5EFE2] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#D2AB5D]">
                Takhti {lesson.number} · {lesson.tajweedRuleTitle}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE2]">
                {lesson.titleEn}
              </h2>
            </div>
            <p className="font-arabic text-2xl sm:text-3xl text-[#F5EFE2]" dir="rtl">
              {lesson.titleAr}
            </p>
          </div>

          {/* Trilingual Teacher Guidance Strip */}
          <div className="mt-4 rounded-xl bg-[#F5EFE2] border border-[#DFD5C2] p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <p className="text-[#1C1A17] leading-relaxed">
              <strong className="text-[#9E7428]">Rule:</strong> {lesson.tajweedRuleDetail}
            </p>
            <p className="font-urdu text-right text-sm text-[#1C1A17]" dir="rtl">
              {lesson.instructionUr}
            </p>
          </div>

          {/* Clean RTL Illuminated Grid of Letters/Words — click any tile to hear real Qari voice! */}
          <div
            className={`mt-5 grid gap-2.5 ${
              isLongWords
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5'
            }`}
            dir="rtl"
          >
            {lesson.tiles.map((tile) => {
              const hasQari = Boolean(getQariClipForId(tile.id));
              const isPlaying = playingTileId === tile.id;
              const colorClass = getTajweedColorClass(tile.category, colorEdition).replace(
                /dark:\S+/g,
                ''
              );

              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => void handleTapTile(tile)}
                  className={`relative rounded-xl border p-3 flex flex-col items-center justify-center min-h-[96px] text-center transition-colors cursor-pointer ${
                    isPlaying
                      ? 'border-[#9E7428] bg-[#ECE4D3] ring-1 ring-[#9E7428]'
                      : 'border-[#DFD5C2] bg-[#FFFFFF] hover:border-[#9E7428]/70 hover:bg-[#F5EFE2]/70'
                  }`}
                >
                  {hasQari && (
                    <span className="no-print absolute top-1.5 left-1.5 text-[9px] font-semibold tracking-wide text-[#1F6B54] uppercase">
                      Qari
                    </span>
                  )}
                  <span
                    className={`font-quran leading-normal ${colorClass}`}
                    style={{
                      fontSize: tile.arabic.length > 10 ? '1.6rem' : tile.arabic.length > 5 ? '2.05rem' : '2.65rem',
                    }}
                  >
                    {tile.arabic}
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium text-[#5C5449]" dir="ltr">
                    {tile.transliteration}
                  </span>
                  <span className="font-urdu text-[11px] text-[#7A7061] leading-tight" dir="rtl">
                    {tile.urduName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Page Footer */}
        <div className="mt-6 pt-3 border-t border-[#DFD5C2] flex items-center justify-between text-[11px] text-[#5C5449]">
          <span>Arooj Noorani Qaida · Illuminated Sanctuary Edition</span>
          <span className="tabular-nums font-medium text-[#1C1A17]">
            Page {idx + 1} of {TOTAL_PAGES}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#141210]/85 backdrop-blur-sm overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redesigned-book-title"
    >
      {/* Top Toolbar (hidden when printing!) */}
      <div className="no-print shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#1C1A17] border-b border-[#322E27] text-[#F5EFE2]">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLogo size={28} variant="dark" />
          <div className="min-w-0">
            <h2 id="redesigned-book-title" className="font-display text-sm sm:text-base font-semibold truncate">
              Arooj Noorani Qaida Book (Redesigned Edition)
            </h2>
            <p className="text-[11px] text-[#B8AF9E] truncate">
              {audioStatus || 'Tap any Arabic letter or word inside the book to hear real voice recitation'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setColorEdition((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3E3930] px-3 py-1.5 text-xs font-medium text-[#F5EFE2] hover:bg-[#2C2822] cursor-pointer"
          >
            <Palette className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{colorEdition ? 'Color Tajweed' : 'Classic Ink'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOriginalScan((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3E3930] px-3 py-1.5 text-xs font-medium text-[#F5EFE2] hover:bg-[#2C2822] cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showOriginalScan ? 'New Book' : 'Old PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C99D4A] text-[#1C1A17] px-3.5 py-1.5 text-xs font-semibold hover:bg-[#D8B064] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close book"
            className="p-1.5 rounded-lg text-[#B8AF9E] hover:text-[#F5EFE2] hover:bg-[#2C2822] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Scrollable Reader */}
      {showOriginalScan ? (
        <div className="flex-1 bg-[#141210]">
          <iframe
            src="/assets/aistudio/Noorani-Qaida_71313578.pdf"
            title="Legacy Noorani Qaida Reference PDF"
            className="w-full h-full border-0"
          />
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-6">
            {/* Screen View: Active Interactive Page */}
            <div className="no-print max-w-4xl mx-auto">
              {renderPageContent(pageIndex)}
            </div>

            {/* Print View: Full Multi-Page Redesigned PDF Book */}
            <div className="hidden arooj-print-only space-y-0">
              {Array.from({ length: TOTAL_PAGES }, (_, idx) => (
                <div key={idx}>{renderPageContent(idx)}</div>
              ))}
            </div>
          </div>

          {/* Bottom Page Navigation Bar */}
          <div className="no-print shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 bg-[#1C1A17] border-t border-[#322E27] text-[#F5EFE2]">
            <button
              type="button"
              disabled={pageIndex <= 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3E3930] px-3.5 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-3 text-xs text-[#CFC5B1]">
              <Volume2 className="h-3.5 w-3.5 text-[#D2AB5D]" aria-hidden="true" />
              <span className="tabular-nums">
                Page <strong className="text-[#F5EFE2]">{pageIndex + 1}</strong> of {TOTAL_PAGES}
              </span>
              <button
                type="button"
                onClick={() => setPageIndex(1)}
                className="hidden sm:inline underline hover:text-[#F5EFE2] cursor-pointer"
              >
                Contents
              </button>
            </div>

            <button
              type="button"
              disabled={pageIndex >= TOTAL_PAGES - 1}
              onClick={() => setPageIndex((p) => Math.min(TOTAL_PAGES - 1, p + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3E3930] px-3.5 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next Page</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
