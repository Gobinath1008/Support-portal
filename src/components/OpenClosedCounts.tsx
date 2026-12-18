import React from 'react';

const isClosed = (status?: string) => ['closed', 'close'].includes((status || '').toLowerCase().trim());

/** "• Open n  • Closed n" for the tickets shown in a table (same rule as the Dashboard: Status = Closed). */
export const OpenClosedCounts: React.FC<{ statuses: (string | undefined)[] }> = ({ statuses }) => {
  const closed = statuses.filter(isClosed).length;
  const open = statuses.length - closed;
  return (
    <span className="inline-flex items-center gap-2.5 pl-2.5 ml-0.5 border-l border-slate-300 text-[11px] font-semibold text-slate-600 tabular-nums">
      <span title="Open" className="inline-flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Open <span className="font-bold text-slate-900">{open}</span>
      </span>
      <span title="Closed (Status = Closed)" className="inline-flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Closed <span className="font-bold text-slate-900">{closed}</span>
      </span>
    </span>
  );
};
