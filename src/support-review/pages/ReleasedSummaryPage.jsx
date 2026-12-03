import React, { useMemo, useState } from 'react';
import { Calendar, TrendingDown, TrendingUp, Filter } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import {
  PAGE4_MODULES,
  getAvailableReleaseYears,
  filterReleasedRecords,
  aggregateReleasedSummaryFromRecords,
} from '../utils/filterAggregator';
import KpiCard from '../components/KpiCard';
import NoDataBanner from '../components/NoDataBanner';
import FilterBar from '../components/FilterBar';
import AddToReportButton from '../components/AddToReportButton';

function getHeatmapStyle(value, maxVal) {
  if (!maxVal || value === 0) return 'bg-slate-50 text-slate-500';
  const ratio = value / maxVal;
  if (ratio >= 0.75) return 'bg-rose-100 text-rose-900 font-semibold';
  if (ratio >= 0.5) return 'bg-amber-100 text-amber-900 font-medium';
  if (ratio >= 0.25) return 'bg-blue-50 text-blue-900';
  return 'bg-emerald-50/70 text-emerald-900';
}

export default function ReleasedSummaryPage() {
  const { data, filters, updateTabFilter, resetTabFilter } = useDashboard();
  const records = data?.records || [];

  // Always scope Released Summary to Status === 'Closed'
  const closedRecords = useMemo(
    () => records.filter((r) => (r.st || '').toLowerCase() === 'closed'),
    [records]
  );

  const availableYears = useMemo(() => getAvailableReleaseYears(closedRecords), [closedRecords]);

  const { years, months } = filters.releasedSummary;

  const hasFilter = Boolean(years.length > 0 || months.length > 0);

  const filteredRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterReleasedRecords(closedRecords, {
      years,
      months,
    });
  }, [closedRecords, hasFilter, years, months]);

  const dynamicData = useMemo(() => {
    if (!hasFilter || closedRecords.length === 0) return null;
    return aggregateReleasedSummaryFromRecords(filteredRecords);
  }, [hasFilter, closedRecords.length, filteredRecords]);

  const summary = dynamicData?.summary;
  const activeMonths = summary?.monthRows || [];
  const firstMonth = activeMonths[0] || null;
  const lastMonth = activeMonths[activeMonths.length - 1] || null;

  const compareDiff =
    firstMonth && lastMonth && activeMonths.length >= 2
      ? lastMonth.total - firstMonth.total
      : 0;
  const comparePct =
    firstMonth && firstMonth.total > 0 && activeMonths.length >= 2
      ? (compareDiff / firstMonth.total) * 100
      : null;

  const maxCellVal = useMemo(() => {
    let max = 0;
    activeMonths.forEach((r) => {
      PAGE4_MODULES.forEach((mod) => {
        if ((r.counts[mod] ?? 0) > max) max = r.counts[mod];
      });
    });
    return max;
  }, [activeMonths]);

  const handleReset = () => {
    resetTabFilter('releasedSummary');
  };

  if (!data) {
    return <NoDataBanner />;
  }

  const pctText =
    comparePct !== null
      ? `${comparePct > 0 ? '+' : ''}${comparePct.toFixed(1)}% vs ${firstMonth?.monthName.slice(0, 3)}`
      : 'Select 2+ months';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Released Summary</h2>
          <p className="mt-1 text-sm text-slate-600">
            Module-wise count of <strong>Closed</strong> tickets for your selected Year, Month(s), or Date Range.
          </p>
        </div>
        {hasFilter && summary && (
          <AddToReportButton
            label="Download"
            signature={`releasedSummary|${years.join(',')}|${months.join(',')}`}
            buildItem={() => ({
              sourceTab: 'Released Summary',
              title: 'Released Summary',
              hasHeatmap: true,
              zeroAsDash: true,
              kpis: [
                ...activeMonths.map((m) => ({
                  label: `${m.monthName.slice(0, 3)} Released`,
                  value: m.total.toLocaleString(),
                })),
                ...(firstMonth && lastMonth && activeMonths.length >= 2
                  ? [
                      {
                        label: `${firstMonth.monthName.slice(0, 3)} to ${lastMonth.monthName.slice(
                          0,
                          3
                        )}`,
                        value: compareDiff > 0 ? `+${compareDiff}` : String(compareDiff),
                        badge:
                          comparePct !== null
                            ? `${comparePct > 0 ? '+' : ''}${Math.round(comparePct)}%`
                            : null,
                      },
                    ]
                  : []),
              ],
              table: {
                headers: ['Month', ...PAGE4_MODULES, 'Grand Total'],
                rows: [
                  ...activeMonths.map((r) => [
                    r.monthName.slice(0, 3),
                    ...PAGE4_MODULES.map((m) => r.counts[m] ?? 0),
                    r.total,
                  ]),
                  [
                    'Grand Total',
                    ...PAGE4_MODULES.map((m) => summary.grandTotalRow.counts[m] ?? 0),
                    summary.grandTotalRow.total,
                  ],
                ],
                hasTotalRow: true,
                highlightTotalCol: true,
              },
            })}
          />
        )}
      </div>

      {records.length > 0 && (
        <FilterBar
          availableYears={availableYears}
          years={years}
          months={months}
          onApply={(next) => updateTabFilter('releasedSummary', next)}
          onReset={handleReset}
          recordCount={filteredRecords.length}
          hideDateRange
          yearLabel="Released Year"
          monthLabel="Released Month(s)"
        />
      )}

      {!hasFilter ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <Filter className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Select a Filter to View Data</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Choose a Year, Month(s), or Date Range above to display the Released Summary (Status = Closed) KPIs and module table.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Cards: Each selected month + First-to-Last difference */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {activeMonths.map((m) => (
              <KpiCard
                key={m.monthCode}
                title={`${m.monthName} Tickets`}
                value={m.total.toLocaleString()}
                subtitle={`Status: Closed • Month ${m.monthCode}`}
                icon={Calendar}
                accent="blue"
              />
            ))}
            {firstMonth && lastMonth && activeMonths.length >= 2 && (
              <KpiCard
                title={`${firstMonth.monthName.slice(0, 3)} to ${lastMonth.monthName.slice(
                  0,
                  3
                )} Difference`}
                value={compareDiff > 0 ? `+${compareDiff}` : compareDiff}
                subtitle={pctText}
                icon={compareDiff <= 0 ? TrendingDown : TrendingUp}
                accent={compareDiff <= 0 ? 'emerald' : 'rose'}
              />
            )}
          </section>

          {/* Detailed Released Summary Table */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Module-wise Released Summary Table
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Low</span>
                <span className="w-4 h-3 rounded bg-emerald-50 border border-emerald-200" />
                <span className="w-4 h-3 rounded bg-blue-50 border border-blue-200" />
                <span className="w-4 h-3 rounded bg-amber-100 border border-amber-200" />
                <span className="w-4 h-3 rounded bg-rose-100 border border-rose-200" />
                <span>High</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">Month</th>
                    {PAGE4_MODULES.map((mod) => (
                      <th key={mod} className="px-3 py-3 text-right min-w-24">
                        {mod}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right bg-slate-100/70 whitespace-nowrap">
                      Grand Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeMonths.map((row) => (
                    <tr key={row.monthCode}>
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {row.monthName}
                      </td>
                      {PAGE4_MODULES.map((mod) => {
                        const val = row.counts[mod] ?? 0;
                        return (
                          <td
                            key={mod}
                            className={`px-3 py-3 text-right tabular-nums border-l border-white ${getHeatmapStyle(
                              val,
                              maxCellVal
                            )}`}
                          >
                            {val.toLocaleString()}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums bg-slate-50">
                        {row.total.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100/80 font-bold border-t border-slate-200">
                    <td className="px-4 py-3 text-slate-900">Grand Total</td>
                    {PAGE4_MODULES.map((mod) => (
                      <td key={mod} className="px-3 py-3 text-right tabular-nums text-slate-900">
                        {(summary?.grandTotalRow.counts[mod] ?? 0).toLocaleString()}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right tabular-nums text-blue-700 bg-blue-50">
                      {(summary?.grandTotalRow.total ?? 0).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
