import React from 'react';
import { FileSpreadsheet } from 'lucide-react';

// Support Review has no upload of its own: data comes from the main Dashboard upload.
export default function NoDataBanner({ title = 'No Support Review Data Yet', message }) {
  return (
    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center max-w-xl mx-auto my-8">
      <div className="w-14 h-14 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
        <FileSpreadsheet className="w-7 h-7" />
      </div>
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">
        {message ||
          'Upload the As On Date Support Status sheet from the main Dashboard (Upload button at the top). All Support Review pages use the same file.'}
      </p>
    </div>
  );
}
