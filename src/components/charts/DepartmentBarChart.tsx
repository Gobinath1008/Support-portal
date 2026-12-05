import React from 'react';
import { DepartmentMetric } from '../../utils/ticketMetrics';

interface DepartmentBarChartProps {
  metrics: DepartmentMetric[];
  onDepartmentClick?: (department: string) => void;
}

export const DepartmentBarChart: React.FC<DepartmentBarChartProps> = ({ metrics, onDepartmentClick }) => {
  const maxCount = Math.max(...metrics.map(m => m.count), 1);

  return (
    <div className="w-full flex-1 flex flex-col justify-between overflow-y-auto pr-1.5 gap-2 custom-scrollbar">
      {metrics.length === 0 ? (
        <div className="h-full flex items-center justify-center text-xs text-slate-400">
          No department data available
        </div>
      ) : (
        metrics.map((m, idx) => {
          const relativeWidth = maxCount > 0 ? (m.count / maxCount) * 100 : 0;

          return (
            <button
              type="button"
              key={m.department}
              onClick={() => onDepartmentClick?.(m.department)}
              title={`Click to view ${m.count} ${m.department} tickets`}
              className={`w-full text-left space-y-1.5 rounded-lg px-2 py-1.5 transition-colors ${
                onDepartmentClick
                  ? 'hover:bg-[#E6F3F6]/70 cursor-pointer group'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-800 group-hover:text-[#006B81] truncate transition-colors" title={m.department}>
                  {m.department}
                </span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-bold text-slate-900">{m.count}</span>
                  <span className="text-[11px] text-slate-500 w-10 text-right">
                    {m.percentage}%
                  </span>
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    idx === 0 ? 'bg-[#006B81]' : idx === 1 ? 'bg-slate-800' : 'bg-slate-500'
                  }`}
                  style={{ width: `${Math.max(relativeWidth, 3)}%` }}
                />
              </div>
            </button>
          );
        })
      )}
    </div>
  );
};
