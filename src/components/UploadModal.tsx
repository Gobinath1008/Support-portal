import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AlertCircle, Check, CornerDownLeft, FileSpreadsheet, Loader2, X } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { detectSheetKind, parseReopenFile, saveReopenData, type ReopenData } from '../utils/reopenSheet';
import { parseTargetDateFile, saveTargetDates, type TargetDateData } from '../utils/targetDateSheet';
import { parseSupportTatFile, saveSupportTatData, type SupportTatData } from '../utils/supportTat';
import { parseTempSolFile, saveTempSolData, type TempSolData } from '../utils/tempSolAnalysis';

/** reopen = the Reopen Sheet tab, already read. Null for an Audit Log export (Target Date history restore). */
interface StagedFile {
  file: File;
  reopen: ReopenData | null;
  tempSol: TempSolData | null; // null also for a Dashboard Sheet made before the Temp Sol Analysis tab
  supportTat?: SupportTatData | null; // null for a Dashboard Sheet made before the Support Live Stoppage TAT tab
  targetDates?: TargetDateData; // the As on Date Sheet, on the Target Date Management page only
}

/** Date and time written in the file name (…_23-12-2026_12-26-PM.xlsx). Null for other names. */
const sheetStamp = (name?: string) => {
  const m = name?.match(/(\d{2})-(\d{2})-(\d{4})_(\d{2})-(\d{2})-(AM|PM)/i);
  if (!m) return null;
  const month = new Date(Number(m[3]), Number(m[2]) - 1, 1).toLocaleDateString('en-GB', { month: 'short' });
  return `${m[1]} ${month} ${m[3]}, ${m[4]}:${m[5]} ${m[6].toUpperCase()}`;
};

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose }) => {
  const { loadNewFile, setToastMessage, activePage } = useTickets();
  const isAsOn = activePage === 'target-dates';
  const sheetName = isAsOn ? 'As on Date Sheet' : 'Dashboard Sheet';
  const [staged, setStaged] = useState<StagedFile | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetState = useCallback(() => {
    setStaged(null);
    setIsChecking(false);
    setIsDragging(false);
    setIsLoading(false);
    setErrorMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      resetState();
    }
  }, [isOpen, resetState]);

  const canUpload = Boolean(staged) && !isLoading && !isChecking;

  // Check the tabs and read the Reopen Sheet now, so a wrong file is reported before anything is replaced
  const stageFile = useCallback(async (file: File) => {
    setErrorMessage(null);
    setStaged(null);
    if (!/\.xlsx?$/i.test(file.name)) {
      setErrorMessage(`"${file.name}" is not an Excel file (.xlsx, .xls).`);
      return;
    }
    setIsChecking(true);
    try {
      if (isAsOn) {
        await new Promise(r => setTimeout(r, 50)); // show "Checking the file…" before the large sheet is read
        setStaged({ file, reopen: null, tempSol: null, targetDates: await parseTargetDateFile(file) });
        return;
      }
      const kind = await detectSheetKind(file);
      setStaged({
        file,
        reopen: kind === 'dashboard' ? await parseReopenFile(file) : null,
        tempSol: kind === 'dashboard' ? await parseTempSolFile(file) : null,
        supportTat: kind === 'dashboard' ? await parseSupportTatFile(file) : null,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : `Could not read "${file.name}".`);
    } finally {
      setIsChecking(false);
    }
  }, [isAsOn]);

  const handleUpload = useCallback(async () => {
    if (!staged) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      if (staged.targetDates) {
        const shared = await saveTargetDates(staged.targetDates);
        setToastMessage(`Loaded As on Date Sheet (${staged.targetDates.tickets.length} tickets)${shared ? '' : '. Not shared with other users: check the network and upload again.'}`);
        resetState();
        onClose();
        return;
      }
      const result = await loadNewFile(staged.file);
      if (!result.success) throw new Error(result.error || 'Failed to process Excel file.');
      if (staged.tempSol) saveTempSolData(staged.tempSol, true);
      if (staged.supportTat) saveSupportTatData(staged.supportTat, true);
      if (staged.reopen) {
        saveReopenData(staged.reopen, true);
        setToastMessage(`Loaded Dashboard Sheet (${staged.reopen.rows.length} reopens)`);
      }
      resetState();
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to process Excel file.');
    } finally {
      setIsLoading(false);
    }
  }, [staged, loadNewFile, setToastMessage, onClose, resetState]);

  // Global 'Enter' key trigger when the sheet is staged
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && canUpload) {
        e.preventDefault();
        handleUpload();
      } else if (e.key === 'Escape' && !isLoading) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, canUpload, isLoading, handleUpload, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      void stageFile(e.target.files[0]);
      e.target.value = ''; // allow choosing the same file again
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isLoading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (!isLoading && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void stageFile(e.dataTransfer.files[0]);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-title"
        className="w-full max-w-lg max-h-full overflow-y-auto bg-white rounded-2xl shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div>
            <h2 id="upload-title" className="text-xl font-bold text-slate-900">Upload {sheetName}</h2>
            <p className="text-sm text-slate-500 mt-0.5">{isAsOn ? 'Only for Target Date Management. Other pages do not change.' : 'One file: tickets and reopens together.'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close"
            className="w-8 h-8 -mr-2 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleFileChange} className="hidden" />

        <div className="relative px-6 py-5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading || isChecking}
            className={`w-full min-h-[104px] p-5 rounded-xl border text-left flex items-center gap-4 transition-colors cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006B81]/40 ${
              isDragging
                ? 'border-dashed border-[#006B81] bg-[#E6F3F6]/60'
                : staged
                  ? 'border-[#006B81] bg-[#E6F3F6]/40'
                  : 'border-dashed border-slate-300 hover:border-[#006B81] hover:bg-slate-50'
            }`}
          >
            <span className={`w-11 h-11 rounded-lg shrink-0 flex items-center justify-center ${staged ? 'bg-[#006B81] text-white' : 'bg-slate-100 text-slate-500'}`}>
              {isChecking ? <Loader2 className="w-5 h-5 animate-spin" /> : staged ? <Check className="w-5 h-5" /> : <FileSpreadsheet className="w-5 h-5" />}
            </span>
            {staged ? (
              <span className="min-w-0 pr-8">
                <span className="block text-base font-semibold text-slate-900">
                  {staged.targetDates || staged.reopen ? sheetName : 'Audit Log'}
                </span>
                <span className="block text-sm text-slate-600 truncate mt-0.5" title={staged.file.name}>
                  {sheetStamp(staged.file.name) ?? staged.file.name}
                </span>
                <span className="block text-xs text-slate-500 tabular-nums mt-0.5">
                  {staged.targetDates ? `${staged.targetDates.tickets.length} open tickets · ` : staged.reopen ? `${staged.reopen.rows.length} reopens · ` : ''}{formatFileSize(staged.file.size)}
                </span>
              </span>
            ) : (
              <span className="min-w-0">
                <span className="block text-base font-semibold text-slate-900">
                  {isChecking ? 'Checking the file…' : isDragging ? 'Drop to add' : 'Drop the file here, or click to browse'}
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">{isAsOn ? 'As on Date Support Status….xlsx' : 'Dashboard_Sheet_….xlsx'}</span>
              </span>
            )}
          </button>
          {staged && !isLoading && (
            <button
              type="button"
              onClick={() => { setStaged(null); setErrorMessage(null); }}
              aria-label="Remove file"
              title="Remove"
              className="absolute top-8 right-9 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {errorMessage && (
          <div role="alert" className="mx-6 mb-5 px-3 py-2.5 rounded-lg text-sm flex items-start gap-2 bg-rose-50 text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
            <span className="min-w-0 break-words">{errorMessage}</span>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-sm text-slate-500" aria-live="polite">
            {isLoading ? 'Reading the sheet…' : staged ? isAsOn ? 'Ready. This replaces the target dates.' : 'Ready. This replaces the current data.' : 'No file chosen'}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="h-9 px-3.5 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!canUpload}
              className={`h-9 px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                canUpload || isLoading ? 'bg-[#006B81] text-white hover:bg-[#005567] cursor-pointer' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {isLoading ? 'Uploading…' : 'Upload'}
              {!isLoading && (
                <kbd className={`inline-flex items-center gap-1 px-1.5 h-5 rounded text-xs font-medium ${canUpload ? 'bg-white/20' : 'bg-slate-200/70'}`}>
                  <CornerDownLeft className="w-3 h-3" /> Enter
                </kbd>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
