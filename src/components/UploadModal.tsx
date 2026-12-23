import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AlertCircle, Check, CornerDownLeft, FileSpreadsheet, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { detectSheetKind, parseReopenFile, saveReopenData, type PortalSheetKind } from '../utils/reopenSheet';

const SLOTS = [
  { kind: 'as-on', label: 'Dashboard As on Sheet', example: 'Dashboard_AS_ON', icon: FileSpreadsheet },
  { kind: 'reopen', label: 'Reopen Sheet', example: 'Reopen_Sheet', icon: RotateCcw },
] as const;
const AUDIT_SLOTS = [{ kind: 'audit', label: 'Audit Log', example: '', icon: FileSpreadsheet }] as const;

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
  const { loadNewFile, setToastMessage } = useTickets();
  const [staged, setStaged] = useState<Partial<Record<PortalSheetKind, File>>>({});
  const [reopenCount, setReopenCount] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetState = useCallback(() => {
    setStaged({});
    setReopenCount(null);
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

  // Both daily sheets are needed. An Audit Log export (Target Date history restore) is still accepted on its own.
  const canUpload = Boolean((staged['as-on'] && staged.reopen) || staged.audit) && !isLoading;

  const stageFiles = useCallback(async (files: File[]) => {
    setErrorMessage(null);
    for (const file of files) {
      if (!/\.xlsx?$/i.test(file.name)) {
        setErrorMessage(`"${file.name}" is not an Excel file (.xlsx, .xls).`);
        continue;
      }
      try {
        const kind = await detectSheetKind(file);
        // Small file: read it now, so a wrong sheet is reported before uploading
        if (kind === 'reopen') setReopenCount((await parseReopenFile(file)).rows.length);
        setStaged(prev => (kind === 'audit' ? { audit: file } : { ...prev, audit: undefined, [kind]: file }));
      } catch (err) {
        setErrorMessage(err instanceof Error && err.message.startsWith('Reopen Sheet') ? err.message : `Could not read "${file.name}".`);
      }
    }
  }, []);

  const handleUpload = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      // Read the Reopen Sheet first: if either sheet is wrong, nothing is replaced
      const reopen = staged.reopen && !staged.audit ? await parseReopenFile(staged.reopen) : null;
      const result = await loadNewFile((staged.audit || staged['as-on'])!);
      if (!result.success) throw new Error(result.error || 'Failed to process Excel file.');
      if (reopen) {
        saveReopenData(reopen, true);
        setToastMessage(`Loaded Dashboard As on Sheet and Reopen Sheet (${reopen.rows.length} reopens)`);
      }
      resetState();
      onClose();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to process Excel file.');
    } finally {
      setIsLoading(false);
    }
  }, [staged, loadNewFile, setToastMessage, onClose, resetState]);

  // Global 'Enter' key trigger when both sheets are staged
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
      void stageFiles(Array.from(e.target.files));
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
      void stageFiles(Array.from(e.dataTransfer.files));
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const slots = staged.audit ? AUDIT_SLOTS : SLOTS;
  const missing = slots.filter(slot => !staged[slot.kind]);
  const asOnStamp = sheetStamp(staged['as-on']?.name);
  const reopenStamp = sheetStamp(staged.reopen?.name);
  const stampsDiffer = Boolean(asOnStamp && reopenStamp && asOnStamp !== reopenStamp);

  const removeFile = (kind: PortalSheetKind) => {
    setStaged(prev => ({ ...prev, [kind]: undefined }));
    setErrorMessage(null);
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
        className="w-full max-w-xl max-h-full overflow-y-auto bg-white rounded-2xl shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div>
            <h2 id="upload-title" className="text-xl font-bold text-slate-900">Upload daily sheets</h2>
            <p className="text-sm text-slate-500 mt-0.5">Drop both files anywhere here, or click a box to browse.</p>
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

        <input ref={fileInputRef} type="file" accept=".xlsx,.xls" multiple onChange={handleFileChange} className="hidden" />

        {/* One box per sheet; a file finds its own box from its content */}
        <div className={`grid gap-3 px-6 py-5 ${slots.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : ''}`}>
          {slots.map(({ kind, label, example, icon: Icon }) => {
            const file = staged[kind];
            const details = file && [kind === 'reopen' && reopenCount !== null && `${reopenCount} reopens`, formatFileSize(file.size)].filter(Boolean).join(' · ');
            return (
              <div key={kind} className="relative">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                  className={`w-full h-44 p-4 rounded-xl border text-left flex flex-col transition-colors cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006B81]/40 ${
                    file
                      ? 'border-[#006B81] bg-[#E6F3F6]/40'
                      : isDragging
                        ? 'border-dashed border-[#006B81] bg-[#E6F3F6]/60'
                        : 'border-dashed border-slate-300 hover:border-[#006B81] hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${file ? 'bg-[#006B81] text-white' : 'bg-slate-100 text-slate-500'}`}>
                    {file ? <Check className="w-5 h-5" /> : <Icon className="w-4 h-4" />}
                  </span>
                  <span className="mt-auto text-base font-semibold text-slate-900">{label}</span>
                  {file ? (
                    <>
                      <span className="w-full text-xs text-slate-600 truncate mt-0.5" title={file.name}>{sheetStamp(file.name) ?? file.name}</span>
                      <span className="text-xs text-slate-500 tabular-nums mt-0.5">{details}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs text-slate-500 mt-0.5">{example}_….xlsx</span>
                      <span className="text-xs font-semibold text-[#006B81] inline-flex items-center gap-1 mt-0.5">
                        <Plus className="w-3 h-3" /> {isDragging ? 'Drop to add' : 'Choose file'}
                      </span>
                    </>
                  )}
                </button>
                {file && !isLoading && (
                  <button
                    type="button"
                    onClick={() => removeFile(kind)}
                    aria-label={`Remove ${label}`}
                    title="Remove"
                    className="absolute top-3 right-3 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {(errorMessage || stampsDiffer) && (
          <div
            role="alert"
            className={`mx-6 mb-5 px-3 py-2.5 rounded-lg text-sm flex items-start gap-2 ${errorMessage ? 'bg-rose-50 text-rose-800' : 'bg-amber-50 text-amber-900'}`}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
            <span className="min-w-0 break-words">
              {errorMessage || 'These two sheets were downloaded at different times. You can still upload, but the counts may not match.'}
            </span>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-sm text-slate-500" aria-live="polite">
            {isLoading
              ? 'Reading the sheets…'
              : missing.length === 0
                ? 'Ready. This replaces the current data.'
                : missing.length === slots.length
                  ? 'Both sheets are needed'
                  : `${missing[0].label} is still needed`}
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
