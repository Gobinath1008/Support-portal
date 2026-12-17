import React from 'react';
import { FileSpreadsheet, UploadCloud, Loader2 } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';

export default function NoDataBanner({ title = 'Daily Basis Sheet Not Uploaded', message }) {
  const { triggerUpload, isProcessing } = useDashboard();

  return (
    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center max-w-xl mx-auto my-8">
      <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
        <FileSpreadsheet className="w-7 h-7" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">
        {message ||
          'Upload the Daily Basis Sheet (Excel) using the button below or in the top-right header to load all Support Review pages.'}
      </p>
      <button
        type="button"
        disabled={isProcessing}
        onClick={triggerUpload}
        className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
      >
        {isProcessing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Processing Excel...
          </>
        ) : (
          <>
            <UploadCloud className="w-4 h-4" />
            Upload Daily Basis Sheet
          </>
        )}
      </button>
    </div>
  );
}
