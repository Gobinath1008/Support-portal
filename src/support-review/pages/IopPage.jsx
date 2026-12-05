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

  const { years, months, fromDate, toDate } = filters.iop;
  const hasFilter = Boolean(years.length > 0 || months.length > 0 || fromDate || toDate);

  const filteredRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterRecords(records, { years, months, fromDate, toDate }).filter((r) => {
      const ts = (r.ts || '').toLowerCase().trim();
      const leaf = ts.includes(' - ') ? ts.split(' - ').pop().trim() : ts;
      return ts !== 'clarified' && leaf !== 'clarified';
    });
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
          onApply={(next) => updateTabFilter('iop', next)}
          onReset={() => resetTabFilter('iop')}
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
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#B7DDB0] text-[#245E37] font-semibold border-b border-white">
                  <tr>
                    <th className="px-4 py-3 text-center">Rank</th>
                    <th className="px-4 py-3 text-left" style={{ fontFamily: 'Cambria, serif' }}>IOP Code</th>
                    <th className="px-4 py-3 text-center">Defect Count</th>
                    <th className="px-4 py-3 text-center">Share of Defects</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white">
                  {top5Iops.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-sm text-slate-500">
                        No defect records with an IOP Code found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    top5Iops.map((item, index) => (
                      <tr key={item.iopCode} className={index % 2 === 0 ? 'bg-white' : 'bg-[#F4F8F2]'}>
                        <td className="px-4 py-3 text-center font-medium text-slate-900">{item.rank}</td>
                        <td className="px-4 py-3 text-left text-[#245E37]" style={{ fontFamily: 'Cambria, serif' }}>
                          {item.iopCode}
                        </td>
                        <td className="px-4 py-3 text-center tabular-nums text-[#245E37]">
                          {item.count.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-center font-semibold tabular-nums bg-[#E2F0DB] text-[#245E37]">
                          {item.sharePct}%
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-[#D9EAD3] font-bold text-[#245E37]">
                    <td className="px-4 py-3" />
                    <td className="px-4 py-3 text-left" style={{ fontFamily: 'Cambria, serif' }}>
                      Top 5 Total
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums">{top5Total.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center tabular-nums">{top5SharePct}%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
