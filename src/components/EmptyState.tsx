import React from 'react';
import { FolderSearch, RotateCcw } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  message: string;
  onReset?: () => void;
  resetLabel?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  message,
  onReset,
  resetLabel = 'Clear Filters',
}) => {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-xl border border-slate-200">
      <div className="w-14 h-14 rounded-full bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mb-4">
        <FolderSearch className="w-7 h-7" />
      </div>
      <h3 className="text-base font-semibold text-slate-900 mb-1">{title}</h3>
      <p className="text-sm text-slate-500 max-w-sm mb-6">{message}</p>
      {onReset && (
        <button
          onClick={onReset}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#006B81] hover:bg-[#005567] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          {resetLabel}
        </button>
      )}
    </div>
  );
};
