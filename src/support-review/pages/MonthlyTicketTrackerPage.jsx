import React, { useMemo } from 'react';
import { Filter } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useDashboard } from '../context/DashboardContext';
import {
  MONTH_NAME_MAP,
  getAvailableYears,
  filterRecords,
} from '../utils/filterAggregator';
import NoDataBanner from '../components/NoDataBanner';
import FilterBar from '../components/FilterBar';

export default function MonthlyTicketTrackerPage() {
  const { data, filters, updateTabFilter, resetTabFilter } = useDashboard();
  const records = data?.records || [];
  const availableYears = useMemo(() => getAvailableYears(records), [records]);

  const { years, months } = filters.monthlyTracker;
  const hasFilter = Boolean(years.length > 0 || months.length > 0);

  // Tickets raised in the selected Year(s) & Month(s)
  const raisedRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterRecords(records, {
      years,
      months,
    });
  }, [records, hasFilter, years, months]);

  const tracker = useMemo(() => {
    if (!hasFilter) return null;

    const byMonth = new Map();
    const byNature = new Map();
    let totalRaised = 0;
    let totalClosed = 0;

    for (const r of raisedRecords) {
      const mCode = r.m || '??';
      if (!byMonth.has(mCode)) {
        byMonth.set(mCode, {
          monthCode: mCode,
          monthName: MONTH_NAME_MAP[mCode] || mCode,
          raised: 0,
          closed: 0,
        });
      }
      const entry = byMonth.get(mCode);
      entry.raised += 1;
      totalRaised += 1;

      const natureName = (r.nat || '').trim() || 'Unspecified';
      if (!byNature.has(natureName)) {
        byNature.set(natureName, {
          nature: natureName,
          raised: 0,
          released: 0,
        });
      }
      const natureEntry = byNature.get(natureName);
      natureEntry.raised += 1;

      if (
        (r.st || '').toLowerCase() === 'closed' &&
        r.ry === r.y &&
        r.rm === r.m
      ) {
        entry.closed += 1;
        totalClosed += 1;
        natureEntry.released += 1;
      }
    }

    const monthRows = Array.from(byMonth.values())
      .sort((a, b) => a.monthCode.localeCompare(b.monthCode))
      .map((row) => ({
        ...row,
        open: row.raised - row.closed,
        rate: row.raised > 0 ? (row.closed / row.raised) * 100 : 0,
      }));

    const natureRows = Array.from(byNature.values()).sort(
      (a, b) => b.raised - a.raised || a.nature.localeCompare(b.nature)
    );

    const totalOpen = totalRaised - totalClosed;
    const totalRate = totalRaised > 0 ? (totalClosed / totalRaised) * 100 : 0;

    return {
      totalRaised,
      totalClosed,
      totalOpen,
      totalRate,
      monthRows,
      natureRows,
    };
  }, [hasFilter, raisedRecords]);

  const handleReset = () => {
    resetTabFilter('monthlyTracker');
  };

  if (!data) {
    return <NoDataBanner />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Monthly Ticket Tracker</h2>
          <p className="mt-1 text-sm text-slate-600">
            Shows tickets <strong>Raised</strong> in each selected month and how many of those were <strong>Closed &amp; Released</strong> in the same month and year.
          </p>
        </div>
      </div>

      {records.length > 0 && (
        <FilterBar
          availableYears={availableYears}
          years={years}
          months={months}
          onApply={(next) => updateTabFilter('monthlyTracker', next)}
          onReset={handleReset}
          recordCount={raisedRecords.length}
          hideDateRange
        />
      )}

      {!hasFilter ? (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
          <div className="w-12 h-12 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <Filter className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">Select a Filter to View Data</h3>
          <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
            Choose Year(s) and Month(s) above and click Apply to track raised tickets and their closure status.
          </p>
        </div>
      ) : (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Monthly Ticket Tracker</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse [&_th]:border-r [&_th]:border-slate-800 [&_th:last-child]:border-r-0 [&_td]:border-r [&_td]:border-slate-200 [&_td:last-child]:border-r-0 [&_tbody_td]:h-9">
                <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                  <tr>
                    <th className="px-3 py-1.5">Month</th>
                    <th className="px-3 py-1.5">Raised</th>
                    <th className="px-3 py-1.5">Closed (of Raised)</th>
                    <th className="px-3 py-1.5">Open</th>
                    <th className="px-3 py-1.5">Closure %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {tracker.monthRows.map((row) => (
                    <tr key={row.monthCode} className="hover:bg-[#E6F3F6]/40 transition-colors">
                      <td className="px-3 py-1 font-semibold text-slate-900">{row.monthName}</td>
                      <td className="px-3 py-1 tabular-nums text-slate-800 font-medium">
                        {row.raised.toLocaleString()}
                      </td>
                      <td className="px-3 py-1 tabular-nums text-emerald-700 font-semibold">
                        {row.closed.toLocaleString()}
                      </td>
                      <td className="px-3 py-1 tabular-nums text-amber-700 font-medium">
                        {row.open.toLocaleString()}
                      </td>
                      <td className="px-3 py-1 tabular-nums font-semibold text-blue-700">
                        {row.rate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                    <td className="px-3 py-1 text-slate-900">Grand Total</td>
                    <td className="px-3 py-1 tabular-nums text-slate-900">
                      {tracker.totalRaised.toLocaleString()}
                    </td>
                    <td className="px-3 py-1 tabular-nums text-emerald-800">
                      {tracker.totalClosed.toLocaleString()}
                    </td>
                    <td className="px-3 py-1 tabular-nums text-amber-800">
                      {tracker.totalOpen.toLocaleString()}
                    </td>
                    <td className="px-3 py-1 tabular-nums text-blue-700">
                      {tracker.totalRate.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">Monthly Ticket Tracker Chart</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={tracker.monthRows.map((r) => ({
                    month: r.monthName.slice(0, 3),
                    Raised: r.raised,
                    Closed: r.closed,
                    Open: r.open,
                  }))}
                  margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Raised" fill="#86efac" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Closed" fill="#16a34a" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Open" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Nature-wise Raised &amp; Released</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse [&_th]:border-r [&_th]:border-slate-800 [&_th:last-child]:border-r-0 [&_td]:border-r [&_td]:border-slate-200 [&_td:last-child]:border-r-0 [&_tbody_td]:h-9">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="px-3 py-1.5">Nature</th>
                  <th className="px-3 py-1.5">Raised</th>
                  <th className="px-3 py-1.5">Released</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tracker.natureRows.map((row) => (
                  <tr key={row.nature} className="hover:bg-[#E6F3F6]/40 transition-colors">
                    <td className="px-3 py-1 font-semibold text-slate-900">{row.nature}</td>
                    <td className="px-3 py-1 tabular-nums text-slate-800 font-medium">
                      {row.raised.toLocaleString()}
                    </td>
                    <td className="px-3 py-1 tabular-nums text-emerald-700 font-semibold">
                      {row.released.toLocaleString()}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                  <td className="px-3 py-1 text-slate-900">Grand Total</td>
                  <td className="px-3 py-1 tabular-nums text-slate-900">
                    {tracker.totalRaised.toLocaleString()}
                  </td>
                  <td className="px-3 py-1 tabular-nums text-emerald-800">
                    {tracker.totalClosed.toLocaleString()}
                  </td>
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
