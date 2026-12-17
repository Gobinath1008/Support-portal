import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  X,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UploadModal: React.FC<UploadModalProps> = ({ isOpen, onClose }) => {
  const { loadNewFile } = useTickets();
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetState = useCallback(() => {
    setStagedFile(null);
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

  const handleProcessFile = useCallback(
    async (fileToProcess: File) => {
      setIsLoading(true);
      setErrorMessage(null);

      const result = await loadNewFile(fileToProcess);
      setIsLoading(false);

      if (result.success) {
        resetState();
        onClose();
      } else {
        setErrorMessage(result.error || 'Failed to process Excel file.');
      }
    },
    [loadNewFile, onClose, resetState]
  );

  // Global 'Enter' key trigger when file is staged
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && stagedFile && !isLoading) {
        e.preventDefault();
        handleProcessFile(stagedFile);
      } else if (e.key === 'Escape' && !isLoading) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, stagedFile, isLoading, handleProcessFile, onClose]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selected = e.target.files[0];
      setStagedFile(selected);
      setErrorMessage(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const dropped = e.dataTransfer.files[0];
      setStagedFile(dropped);
      setErrorMessage(null);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Upload / Replace As on Date Sheet</h2>
            <p className="text-xs text-slate-500">Atomic reset: replaces all tickets & resets filters</p>
          </div>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-900 text-white text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#38BDF8] mt-0.5" />
              <div className="leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-[#006B81] bg-[#E6F3F6]/60'
                : 'border-slate-200 hover:border-[#006B81]/60 hover:bg-slate-50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-14 h-14 rounded-full bg-[#E6F3F6] text-[#006B81] mx-auto flex items-center justify-center mb-3">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              Drag & Drop the As on Date Support Status sheet here
            </h3>
            <p className="text-xs text-slate-400 mt-1">or click to browse (.xlsx, .xls)</p>
          </div>

          {/* Staged File Info */}
          {stagedFile && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-10 h-10 rounded-lg bg-[#E6F3F6] text-[#006B81] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="truncate">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {stagedFile.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatFileSize(stagedFile.size)}
                  </div>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#006B81] flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-4 h-4" /> Ready
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => stagedFile && handleProcessFile(stagedFile)}
            disabled={!stagedFile || isLoading}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all ${
              !stagedFile || isLoading
                ? 'bg-slate-300 cursor-not-allowed'
                : 'bg-[#006B81] hover:bg-[#005567] cursor-pointer'
            }`}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <span>Analyze & Generate Report (Press Enter)</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
