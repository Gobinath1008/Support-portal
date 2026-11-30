import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { useTickets } from '../context/TicketContext';

export const Toast: React.FC = () => {
  const { toastMessage, setToastMessage, warnings, dismissWarning } = useTickets();

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => {
        setToastMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toastMessage, setToastMessage]);

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-md w-full pointer-events-none">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="pointer-events-auto bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-slate-800 animate-slideUp">
          <div className="w-7 h-7 rounded-full bg-[#006B81]/30 text-[#38BDF8] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-xs font-medium flex-1">{toastMessage}</div>
          <button
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Warnings Banner */}
      {warnings.length > 0 && (
        <div className="pointer-events-auto bg-white border border-slate-300 text-slate-900 p-3.5 rounded-2xl shadow-lg space-y-2 animate-slideUp">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold text-xs text-[#006B81]">
              <AlertTriangle className="w-4 h-4 text-[#006B81]" />
              <span>Import Notice ({warnings.length})</span>
            </div>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-1 text-[11px] text-slate-600">
            {warnings.map((w, idx) => (
              <div key={idx} className="flex items-start justify-between gap-2">
                <span>• {w}</span>
                <button
                  onClick={() => dismissWarning(idx)}
                  className="text-slate-400 hover:text-slate-900"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
