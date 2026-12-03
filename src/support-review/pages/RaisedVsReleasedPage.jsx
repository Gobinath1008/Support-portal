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
  filterReleasedRecords,
} from '../utils/filterAggregator';
import NoDataBanner from '../components/NoDataBanner';
import FilterBar from '../components/FilterBar';
import AddToReportButton from '../components/AddToReportButton';

export default function RaisedVsReleasedPage() {
  const { data, filters, updateTabFilter, resetTabFilter } = useDashboard();
  const records = data?.records || [];
  const availableYears = useMemo(() => getAvailableYears(records), [records]);

  const { years, months } = filters.raisedVsReleased;

  const hasFilter = Boolean(years.length > 0 || months.length > 0);

  // Raised: filtered strictly by Raised Year & Raised Month
  const raisedRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterRecords(records, {
      years,
      months,
    });
  }, [records, hasFilter, years, months]);

  // Released: uses the exact Released Summary logic (Status = Closed + Rel Year + Rel Month)
  const releasedRecords = useMemo(() => {
    if (!hasFilter) return [];
    return filterReleasedRecords(records, {
      years,
      months,
    });
  }, [records, hasFilter, years, months]);

  const comparison = useMemo(() => {
    if (!hasFilter) return null;

    const byMonth = new Map();

    for (const r of raisedRecords) {
      const mCode = r.m || '??';
      if (!byMonth.has(mCode)) {
        byMonth.set(mCode, {
          monthCode: mCode,
          monthName: MONTH_NAME_MAP[mCode] || mCode,
          raised: 0,
          released: 0,
        });
      }
      byMonth.get(mCode).raised += 1;
    }

    for (const r of releasedRecords) {
      const mCode = r.rm || '??';
      if (!byMonth.has(mCode)) {
        byMonth.set(mCode, {
          monthCode: mCode,
          monthName: MONTH_NAME_MAP[mCode] || mCode,
          raised: 0,
          released: 0,
        });
      }
      byMonth.get(mCode).released += 1;
    }

    const monthRows = Array.from(byMonth.values())
      .sort((a, b) => a.monthCode.localeCompare(b.monthCode))
      .map((row) => ({
        ...row,
        rate: row.raised > 0 ? (row.released / row.raised) * 100 : 0,
      }));

    const totalRaised = raisedRecords.length;
    const totalReleased = releasedRecords.length;
    const totalRate = totalRaised > 0 ? (totalReleased / totalRaised) * 100 : 0;

    return {
      totalRaised,
      totalReleased,
      totalRate,
      monthRows,
    };
  }, [hasFilter, raisedRecords, releasedRecords]);

  const handleReset = () => {
    resetTabFilter('raisedVsReleased');
  };

  if (!data) {
    return <NoDataBanner />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Raised vs Released</h2>
          <p className="mt-1 text-sm text-slate-600">
            Compares <strong>Raised</strong> tickets (by Raised Month/Year) against{' '}
            <strong>Released</strong> tickets (Status = Closed, by Released Month/Year).
          </p>
        </div>
        {hasFilter && comparison && (
          <AddToReportButton
            label="Download"
            signature={`raisedVsReleased|${years.join(',')}|${months.join(',')}`}
            buildItem={() => ({
              sourceTab: 'Raised vs Released',
              title: 'Raised vs Released',
              table: {
                headers: ['Month', 'Raised', 'Released', 'Release %'],
                rows: [
                  ...comparison.monthRows.map((r) => [
                    r.monthName.slice(0, 3),
                    r.raised,
                    r.released,
                    `${r.rate.toFixed(1)}%`,
                  ]),
                  [
                    'Grand Total',
                    comparison.totalRaised,
                    comparison.totalReleased,
                    `${comparison.totalRate.toFixed(1)}%`,
                  ],
                ],
                hasTotalRow: true,
              },
              chart: {
                labels: comparison.monthRows.map((r) => r.monthName.slice(0, 3)),
                series: [
                  { name: 'Raised', values: comparison.monthRows.map((r) => r.raised) },
                  { name: 'Released', values: comparison.monthRows.map((r) => r.released) },
                ],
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
          onApply={(next) => updateTabFilter('raisedVsReleased', next)}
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
            Choose a Year or Month(s) above to view Month-wise Raised vs Released.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Month-wise Raised vs Released</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Month</th>
                    <th className="px-5 py-3 text-right">Raised</th>
                    <th className="px-5 py-3 text-right">Released</th>
                    <th className="px-5 py-3 text-right">Release %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparison.monthRows.map((row) => (
                    <tr key={row.monthCode} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-semibold text-slate-900">{row.monthName}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-800 font-medium">
                        {row.raised.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums text-emerald-700 font-semibold">
                        {row.released.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums font-semibold text-blue-700">
                        {row.rate.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100/80 font-bold border-t border-slate-200">
                    <td className="px-5 py-3 text-slate-900">Grand Total</td>
                    <td className="px-5 py-3 text-right tabular-nums text-slate-900">
                      {comparison.totalRaised.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-emerald-800">
                      {comparison.totalReleased.toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-blue-700">
                      {comparison.totalRate.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900 mb-4">Raised vs Released Chart</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={comparison.monthRows.map((r) => ({
                    month: r.monthName.slice(0, 3),
                    Raised: r.raised,
                    Released: r.released,
                  }))}
                  margin={{ top: 10, right: 12, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Raised" fill="#86efac" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Released" fill="#16a34a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
