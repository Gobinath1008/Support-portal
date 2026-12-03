import React from 'react';
import { Download, Check } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';

export default function AddToReportButton({
  buildItem,
  signature,
  label = 'Download',
  disabled = false,
}) {
  const { reportItems, addReportItem } = useDashboard();

  const isAlreadySaved = Boolean(
    signature && reportItems.some((item) => item.signature === signature)
  );

  const handleClick = () => {
    if (isAlreadySaved || disabled) return;
    const item = buildItem();
    if (!item) return;
    addReportItem({ ...item, signature });
  };

  return (
    <button
      type="button"
      disabled={disabled || isAlreadySaved}
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
        isAlreadySaved
          ? 'bg-emerald-600 text-white cursor-default'
          : 'bg-blue-600 text-white hover:bg-blue-700 shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'
      }`}
    >
      {isAlreadySaved ? (
        <>
          <Check className="w-4 h-4" />
          <span>Saved to Data Report</span>
        </>
      ) : (
        <>
          <Download className="w-4 h-4" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
