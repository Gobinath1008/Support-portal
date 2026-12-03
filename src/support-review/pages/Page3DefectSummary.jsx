import React, { useMemo, useState } from 'react';
import { Bug, TrendingDown, TrendingUp, Filter } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import {
  PAGE3_MODULES,
  getAvailableYears,
  filterRecords,
  aggregatePage3FromRecords,
} from '../utils/filterAggregator';
import KpiCard from '../components/KpiCard';
import NoDataBanner from '../components/NoDataBanner';
import FilterBar from '../components/FilterBar';
import AddToReportButton from '../components/AddToReportButton';

export default function Page3DefectSummary() {
  const { data, filters, updateTabFilter, resetTabFilter } = useDashboard();
  const records = data?.records || [];
  const availableYears = useMemo(() => getAvailableYears(records), [records]);

  const { years, months, fromDate, toDate } = filters.defectSummary;

  const hasFilter = Boolean(years.length > 0 || months.length > 0 || fromDate || toDate);

  const filteredRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterRecords(records, {
      years,
      months,
      fromDate,
      toDate,
    });
  }, [records, hasFilter, years, months, fromDate, toDate]);

  const dynamicData = useMemo(() => {
    if (!hasFilter || records.length === 0) return null;
    return aggregatePage3FromRecords(filteredRecords);
  }, [hasFilter, records.length, filteredRecords]);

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

  const changeRow = useMemo(() => {
    if (!firstMonth || !lastMonth || activeMonths.length < 2) return null;
    const diffs = {};
    PAGE3_MODULES.forEach((mod) => {
      diffs[mod] = (lastMonth.counts[mod] ?? 0) - (firstMonth.counts[mod] ?? 0);
    });
    return {
      label: `${lastMonth.monthName.slice(0, 3)} vs ${firstMonth.monthName.slice(0, 3)} Change`,
      diffs,
      totalDiff: lastMonth.total - firstMonth.total,
    };
  }, [firstMonth, lastMonth, activeMonths.length]);

  const handleReset = () => {
    resetTabFilter('defectSummary');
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
          <h2 className="text-xl font-bold text-slate-900">Month-wise Defect Summary</h2>
          <p className="mt-1 text-sm text-slate-600">
            Select Year, Month(s), or Date Range below to view month-wise defect counts across all modules.
          </p>
        </div>
        {hasFilter && summary && (
          <AddToReportButton
            label="Download"
            signature={`defectSummary|${years.join(',')}|${months.join(',')}|${fromDate}|${toDate}`}
            buildItem={() => ({
              sourceTab: 'Month-wise Defect Summary',
              title: 'Month-wise Defect Summary',
              hasHeatmap: true,
              zeroAsDash: true,
              kpis: [
                ...activeMonths.map((m, idx) => {
                  const prev = idx > 0 ? activeMonths[idx - 1] : null;
                  let badge = null;
                  if (prev && prev.total > 0) {
                    const p = Math.round(((m.total - prev.total) / prev.total) * 100);
                    badge = `${p > 0 ? '+' : ''}${p}% vs ${prev.monthName.slice(0, 3)}`;
                  }
                  return {
                    label: `${m.monthName.slice(0, 3)} total`,
                    value: m.total.toLocaleString(),
                    badge,
                  };
                }),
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
                headers: ['Month', ...PAGE3_MODULES, 'Total'],
                rows: [
                  ...activeMonths.map((r) => [
                    r.monthName.slice(0, 3),
                    ...PAGE3_MODULES.map((m) => r.counts[m] ?? 0),
                    r.total,
                  ]),
                  [
                    'Total',
                    ...PAGE3_MODULES.map((m) => summary.grandTotalRow.counts[m] ?? 0),
                    summary.grandTotalRow.total,
                  ],
                  ...(changeRow
                    ? [
                        [
                          `${lastMonth.monthName.slice(0, 3)} vs ${firstMonth.monthName.slice(
                            0,
                            3
                          )}`,
                          ...PAGE3_MODULES.map((m) => changeRow.diffs[m]),
                          changeRow.totalDiff,
                        ],
                      ]
                    : []),
                ],
                hasTotalRow: true,
                hasChangeRow: Boolean(changeRow),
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
          fromDate={fromDate}
          toDate={toDate}
          onApply={(next) => updateTabFilter('defectSummary', next)}
          onReset={handleReset}
          recordCount={filteredRecords.length}
        />
      )}

      {!hasFilter ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <Filter className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Select a Filter to View Data</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Choose a Year, Month(s), or Date Range above to display the Defect Summary KPIs and module table.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Cards: Each selected month + First-to-Last difference */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {activeMonths.map((m) => (
              <KpiCard
                key={m.monthCode}
                title={`${m.monthName} Defects`}
                value={m.total.toLocaleString()}
                subtitle={`Month ${m.monthCode}`}
                icon={Bug}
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

          {/* Defect Summary Table */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Defect Summary Table</h3>
              </div>
              <div className="hidden sm:flex items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Reduced
                </span>
                <span className="inline-flex items-center gap-1 text-rose-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Increased
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Unchanged
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    {PAGE3_MODULES.map((mod) => (
                      <th key={mod} className="px-3 py-3 text-right">
                        {mod}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right bg-slate-100/70">Monthly Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeMonths.map((row) => (
                    <tr key={row.monthCode} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{row.monthName}</td>
                      {PAGE3_MODULES.map((mod) => (
                        <td key={mod} className="px-3 py-3 text-right tabular-nums text-slate-700">
                          {row.counts[mod] ?? 0}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums bg-slate-50/60">
                        {row.total.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold border-t border-slate-200">
                    <td className="px-4 py-3 text-slate-900">Grand Total</td>
                    {PAGE3_MODULES.map((mod) => (
                      <td key={mod} className="px-3 py-3 text-right tabular-nums text-slate-900">
                        {(summary?.grandTotalRow.counts[mod] ?? 0).toLocaleString()}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right tabular-nums text-blue-700 bg-blue-50/50">
                      {(summary?.grandTotalRow.total ?? 0).toLocaleString()}
                    </td>
                  </tr>
                  {changeRow && (
                    <tr className="border-t border-slate-200 bg-white font-semibold">
                      <td className="px-4 py-3 text-slate-700">{changeRow.label}</td>
                      {PAGE3_MODULES.map((mod) => {
                        const diff = changeRow.diffs[mod];
                        const badgeClass =
                          diff < 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : diff > 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-slate-600';
                        return (
                          <td key={mod} className="px-3 py-3 text-right tabular-nums">
                            <span className={`inline-block px-2 py-0.5 rounded-md text-xs ${badgeClass}`}>
                              {diff > 0 ? `+${diff}` : diff}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-right tabular-nums">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md text-xs ${
                            changeRow.totalDiff < 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : changeRow.totalDiff > 0
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {changeRow.totalDiff > 0 ? `+${changeRow.totalDiff}` : changeRow.totalDiff}
                        </span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
