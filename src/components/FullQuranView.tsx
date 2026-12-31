import React, { useState } from 'react';
import { BookOpenText, Headphones } from 'lucide-react';
import type { DisplaySettings, ParentalSettings, UrduTranslationId } from '../types';
import { DEFAULT_UR_EDITION } from '../data/islamicSettings';
import { QuranAudioPlayer } from './QuranAudioPlayer';
import { SurahReaderView } from './SurahReaderView';

interface FullQuranViewProps {
  display: DisplaySettings;
  parental: ParentalSettings;
  isOnline: boolean;
  initialSurahNumber: number;
  initialAyahNumber?: number;
  onUpdateDisplay: (next: DisplaySettings) => void;
  onUpdateAdvanceBookmark: (surahNumber: number, ayahNumber: number) => void;
}

type QuranMode = 'audio' | 'read';

/** Standalone home-page Full Quran experience: 114-surah audio + read along, no unlock gate. */
export const FullQuranView: React.FC<FullQuranViewProps> = ({
  display,
  parental,
  isOnline,
  initialSurahNumber,
  initialAyahNumber,
  onUpdateDisplay,
  onUpdateAdvanceBookmark,
}) => {
  const [mode, setMode] = useState<QuranMode>('audio');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#DFD5C2] dark:border-[#322E27] pb-5">
        <div className="space-y-1">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F6B54] dark:text-[#57B593]">
            <Headphones className="h-4 w-4" aria-hidden="true" />
            <span>114 Surahs · Real Qari Recitation · Offline Ready</span>
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C1A17] dark:text-[#F3EDE0]">
            Full Quran Audio &amp; Read
          </h1>
          <p className="text-sm text-[#5C5449] dark:text-[#B8AF9E]">
            Listen and read verse by verse with 6 Arabic Qaris, spoken translations, 40+ translation languages and word-by-word offline recitation.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#ECE4D3] dark:bg-[#26231E] self-start md:self-auto">
          {(
            [
              { id: 'audio', label: 'Audio & Translation', Icon: Headphones },
              { id: 'read', label: 'Word-by-Word Read', Icon: BookOpenText },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                mode === id
                  ? 'bg-[#FBF8F1] dark:bg-[#1C1A17] text-[#1C1A17] dark:text-[#F3EDE0]'
                  : 'text-[#5C5449] dark:text-[#B8AF9E]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {mode === 'audio' ? (
        <QuranAudioPlayer
          initialSurahNumber={initialSurahNumber}
          initialAyahNumber={initialAyahNumber}
          urduTranslation={display.urduTranslation ?? DEFAULT_UR_EDITION}
          offlineOnlyAudio={parental.offlineOnlyAudio}
          onUpdateUrduTranslation={(id: UrduTranslationId) =>
            onUpdateDisplay({ ...display, urduTranslation: id })
          }
          onUpdateAdvanceBookmark={onUpdateAdvanceBookmark}
        />
      ) : (
        <SurahReaderView
          display={display}
          parental={parental}
          isOnline={isOnline}
          onUpdateDisplay={onUpdateDisplay}
        />
      )}
    </div>
  );
};
