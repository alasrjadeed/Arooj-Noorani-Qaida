import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { exportAllData, importAllData } from '../utils/storage';

interface BackupActionsProps {
  onReloadFromBackup: () => void;
  compact?: boolean;
}

/** Export / import progress JSON with clear icons, usable on Home and Parental Controls. */
export const BackupActions: React.FC<BackupActionsProps> = ({
  onReloadFromBackup,
  compact = false,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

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
        setStatusMsg(`Backup restored (${res.importedCount ?? 0} profile(s)).`);
      } else {
        setStatusMsg(res.error ?? 'Could not restore this backup file.');
      }
    };
    reader.onerror = () => setStatusMsg('Could not read this file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  const btnClass =
    'inline-flex items-center gap-1.5 rounded-lg border border-[#DFD5C2] dark:border-[#322E27] px-3.5 py-2 text-xs font-medium text-[#1C1A17] dark:text-[#F3EDE0] hover:border-[#9E7428] hover:bg-[#ECE4D3]/60 dark:hover:bg-[#26231E] cursor-pointer';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button type="button" onClick={handleExport} className={btnClass}>
          <Download className="h-3.5 w-3.5 text-[#9E7428] dark:text-[#D2AB5D]" aria-hidden="true" />
          <span>Export JSON</span>
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={btnClass}
        >
          <Upload className="h-3.5 w-3.5 text-[#1F6B54] dark:text-[#57B593]" aria-hidden="true" />
          <span>Import JSON</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportFile}
        />
      </div>
      {statusMsg && (
        <p className="text-[11px] text-[#1F6B54] dark:text-[#57B593]" role="status">
          {statusMsg}
        </p>
      )}
      {!compact && (
        <p className="text-[11px] text-[#5C5449] dark:text-[#B8AF9E]">
          Includes all learner profiles, lesson mastery, Hifz progress, bookmarks and settings.
        </p>
      )}
    </div>
  );
};
