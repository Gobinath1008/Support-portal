import React from 'react';

export default function KpiCard({ title, value, subtitle, icon: Icon, trend, accent = 'blue' }) {
  const accentStyles = {
    blue: 'bg-blue-50 text-blue-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    amber: 'bg-amber-50 text-amber-600',
    slate: 'bg-slate-100 text-slate-600',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 leading-snug">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-lg shrink-0 ${accentStyles[accent] || accentStyles.blue}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {(subtitle || trend !== undefined) && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          {trend !== undefined && trend !== null && (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full font-semibold ${
                trend < 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : trend > 0
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {trend > 0 ? `+${trend}` : trend}
            </span>
          )}
          {subtitle && <span className="text-slate-500 truncate">{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
