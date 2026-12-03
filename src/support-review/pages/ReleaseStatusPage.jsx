import React, { useMemo, useState } from 'react';
import { Activity, CheckCircle2, Filter, Clock } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';
import {
  MONTH_NAME_MAP,
  getAvailableYears,
  filterRecords,
} from '../utils/filterAggregator';
import KpiCard from '../components/KpiCard';
import NoDataBanner from '../components/NoDataBanner';
import FilterBar from '../components/FilterBar';
import AddToReportButton from '../components/AddToReportButton';

export default function ReleaseStatusPage() {
  const { data, filters, updateTabFilter, resetTabFilter } = useDashboard();
  const records = data?.records || [];

  // Always scope Live Status to Live Stoppage === 'Yes'
  const liveStoppageRecords = useMemo(
    () => records.filter((r) => r.ls.toLowerCase() === 'yes'),
    [records]
  );

  const availableYears = useMemo(
    () => getAvailableYears(liveStoppageRecords),
    [liveStoppageRecords]
  );

  const { years, months, fromDate, toDate } = filters.liveStatus;

  const hasFilter = Boolean(years.length > 0 || months.length > 0 || fromDate || toDate);

  const filteredRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterRecords(liveStoppageRecords, {
      years,
      months,
      fromDate,
      toDate,
    });
  }, [liveStoppageRecords, hasFilter, years, months, fromDate, toDate]);

  const liveStats = useMemo(() => {
    if (!hasFilter) return null;
    let closedCount = 0;
    let readyForRelease = 0;
    const tempByMonth = new Map();

    for (const r of filteredRecords) {
      if (r.st.toLowerCase() === 'closed') closedCount += 1;

      const tsLower = r.ts.toLowerCase();
      const actLower = (r.act || '').toLowerCase();
      if (
        tsLower === 'solved' &&
        (actLower === 'support' || actLower === 'qa' || actLower === 'quality assurance')
      ) {
        readyForRelease += 1;
      }

      const monthKey = r.m || '??';
      const monthName = MONTH_NAME_MAP[monthKey] || monthKey;
      if (!tempByMonth.has(monthKey)) {
        tempByMonth.set(monthKey, {
          monthCode: monthKey,
          monthName,
          pending: 0,
          given: 0,
          total: 0,
        });
      }
      const entry = tempByMonth.get(monthKey);
      const isTempGiven = (r.tempSolutionCol || '').toLowerCase() === 'yes';
      if (isTempGiven) entry.given += 1;
      else entry.pending += 1;
      entry.total += 1;
    }

    const tempRows = Array.from(tempByMonth.values()).sort((a, b) =>
      a.monthCode.localeCompare(b.monthCode)
    );
    const tempTotals = tempRows.reduce(
      (acc, row) => ({
        pending: acc.pending + row.pending,
        given: acc.given + row.given,
        total: acc.total + row.total,
      }),
      { pending: 0, given: 0, total: 0 }
    );

    return {
      total: filteredRecords.length,
      closedCount,
      readyForRelease,
      tempRows,
      tempTotals,
    };
  }, [hasFilter, filteredRecords]);

  const handleReset = () => {
    resetTabFilter('liveStatus');
  };

  if (!data) {
    return <NoDataBanner />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Live Status</h2>
        </div>
        {hasFilter && liveStats && (
          <AddToReportButton
            label="Download"
            signature={`liveStatus|${years.join(',')}|${months.join(',')}|${fromDate}|${toDate}`}
            buildItem={() => ({
              sourceTab: 'Live Status',
              title: 'Live Stoppage Summary',
              kpis: [
                { label: 'Total', value: liveStats.total.toLocaleString() },
                {
                  label: 'Released',
                  value: liveStats.closedCount.toLocaleString(),
                  badge:
                    liveStats.total > 0
                      ? `${Math.round((liveStats.closedCount / liveStats.total) * 100)}%`
                      : '0%',
                  dotColor: '#1B4326',
                },
                {
                  label: 'Ready for release',
                  value: liveStats.readyForRelease.toLocaleString(),
                  badge:
                    liveStats.total > 0
                      ? `${Math.round((liveStats.readyForRelease / liveStats.total) * 100)}%`
                      : '0%',
                  dotColor: '#2E7D4F',
                },
              ],
              subTableTitle: 'Temporary Solution Summary',
              table: {
                headers: ['Raised month', 'Pending for Temp Sol', 'Temp Sol Given', 'Grand total'],
                rows: [
                  ...liveStats.tempRows.map((r) => [
                    r.monthName.slice(0, 3),
                    r.pending,
                    r.given,
                    r.total,
                  ]),
                  [
                    'Grand total',
                    liveStats.tempTotals.pending,
                    liveStats.tempTotals.given,
                    liveStats.tempTotals.total,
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
          fromDate={fromDate}
          toDate={toDate}
          onApply={(next) => updateTabFilter('liveStatus', next)}
          onReset={handleReset}
          recordCount={filteredRecords.length}
        />
      )}

      {!hasFilter ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <Filter className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Select Raised Year or Month</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Choose a Raised Year, Raised Month(s), or Date Range above to view Live Stoppage = Yes tickets.
          </p>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <KpiCard
              title="Total Tickets"
              value={liveStats.total.toLocaleString()}
              subtitle="Live Stoppage = Yes"
              icon={Activity}
              accent="blue"
            />
            <KpiCard
              title="Released Tickets"
              value={liveStats.closedCount.toLocaleString()}
              subtitle="Status: Closed"
              icon={CheckCircle2}
              accent="emerald"
            />
            <KpiCard
              title="Ready for Release"
              value={liveStats.readyForRelease.toLocaleString()}
              subtitle="Solved • Support / QA"
              icon={Clock}
              accent="blue"
            />
          </section>

          {/* Temporary Solution Summary Table */}
          <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Temporary Solution Summary</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-emerald-900 text-white text-xs font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Raised Month</th>
                    <th className="px-5 py-3 text-center">Pending for Temp Sol</th>
                    <th className="px-5 py-3 text-center">Temp Sol Given</th>
                    <th className="px-5 py-3 text-center">Grand Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {liveStats.tempRows.map((row) => (
                    <tr key={row.monthCode} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-900">
                        {row.monthName.slice(0, 3)}
                      </td>
                      <td className="px-5 py-3 text-center tabular-nums text-slate-800">
                        {row.pending.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-center tabular-nums text-slate-800">
                        {row.given.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-center font-bold tabular-nums text-slate-900 bg-emerald-50/70">
                        {row.total.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-emerald-100/70 font-bold border-t border-emerald-200">
                    <td className="px-5 py-3 text-slate-900">Grand Total</td>
                    <td className="px-5 py-3 text-center tabular-nums text-slate-900">
                      {liveStats.tempTotals.pending.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-center tabular-nums text-slate-900">
                      {liveStats.tempTotals.given.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-center tabular-nums text-slate-900">
                      {liveStats.tempTotals.total.toLocaleString()}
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
