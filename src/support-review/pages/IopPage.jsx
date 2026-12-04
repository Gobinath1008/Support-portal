import React, { useMemo } from 'react';
import { Layers, Bug, Award, Filter } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import { getAvailableYears, filterRecords, aggregateTopIopCodes } from '../utils/filterAggregator';
import KpiCard from '../components/KpiCard';
import NoDataBanner from '../components/NoDataBanner';
import FilterBar from '../components/FilterBar';

export default function IopPage() {
  const { data, filters, updateTabFilter, resetTabFilter } = useDashboard();
  const records = data?.records || [];
  const availableYears = useMemo(() => getAvailableYears(records), [records]);

  const { years, months, fromDate, toDate } = filters.defectSummary;
  const hasFilter = Boolean(years.length > 0 || months.length > 0 || fromDate || toDate);

  const filteredRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterRecords(records, { years, months, fromDate, toDate });
  }, [records, hasFilter, years, months, fromDate, toDate]);

  const { totalDefects, topIops: top5Iops } = useMemo(
    () => aggregateTopIopCodes(filteredRecords),
    [filteredRecords]
  );

  if (!data) {
    return <NoDataBanner />;
  }

  const top5Total = top5Iops.reduce((sum, item) => sum + item.count, 0);
  const top5SharePct =
    totalDefects > 0 ? ((top5Total / totalDefects) * 100).toFixed(1) : '0.0';
  const maxTopCount = top5Iops[0]?.count || 1;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">IOP (Top 5 Defect IOP Codes)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Select Year, Month(s), or Date Range below to view the Top 5 <strong>IOP Codes</strong> with the highest <strong>Defect</strong> counts.
        </p>
      </div>

      {records.length > 0 && (
        <FilterBar
          availableYears={availableYears}
          years={years}
          months={months}
          fromDate={fromDate}
          toDate={toDate}
          onApply={(next) => updateTabFilter('defectSummary', next)}
          onReset={() => resetTabFilter('defectSummary')}
          recordCount={filteredRecords.length}
        />
      )}

      {!hasFilter ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto mb-3">
            <Filter className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Select a Filter to View Top 5 IOP</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Choose a Year, Month(s), or Date Range above and click <strong>Apply</strong> to see the Top 5 defect IOP Codes.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard
              title="Total Defects (Filtered)"
              value={totalDefects.toLocaleString()}
              subtitle="Nature = Defect"
              icon={Bug}
              accent="blue"
            />
            <KpiCard
              title="Top #1 IOP Code"
              value={top5Iops[0] ? top5Iops[0].count.toLocaleString() : '0'}
              subtitle={top5Iops[0] ? top5Iops[0].iopCode : 'No IOP Code'}
              icon={Award}
              accent="amber"
            />
            <KpiCard
              title="Top 5 Combined"
              value={top5Total.toLocaleString()}
              subtitle={`${top5SharePct}% of filtered defects`}
              icon={Layers}
              accent="emerald"
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Top 5 IOP Codes (Defects)</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ranked by highest defect count for the selected period
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#E6F3F6] text-[#006B81]">
                Top 5
              </span>
            </div>

            {top5Iops.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No defect records with an IOP Code found for the selected filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {top5Iops.map((item) => {
                  const barPct = Math.max(6, Math.round((item.count / maxTopCount) * 100));
                  return (
                    <div key={item.iopCode} className="px-5 py-4 hover:bg-slate-50 transition-colors space-y-2">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                              item.rank === 1
                                ? 'bg-[#006B81] text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            #{item.rank}
                          </span>
                          <span className="text-sm font-semibold text-slate-900 truncate" title={item.iopCode}>
                            {item.iopCode}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 tabular-nums">
                          <span className="text-base font-bold text-[#006B81]">
                            {item.count.toLocaleString()}
                          </span>
                          <span className="text-xs font-medium text-slate-500 w-12 text-right">
                            {item.sharePct}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            item.rank === 1 ? 'bg-[#006B81]' : 'bg-slate-700'
                          }`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
