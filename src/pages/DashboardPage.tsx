import React, { useMemo } from 'react';
import {
  Ticket,
  Wrench,
  CalendarDays,
  AlertTriangle,
  ArrowRight,
  AlertOctagon,
  Upload,
  Download,
} from 'lucide-react';
import { useTickets, INITIAL_FILTERS } from '../context/TicketContext';
import { KpiCard } from '../components/KpiCard';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';
import { DepartmentBarChart } from '../components/charts/DepartmentBarChart';
import { downloadSampleExcel } from '../utils/sampleDataGenerator';
import { computeMonthModuleMatrix } from '../utils/ticketMetrics';

export const DashboardPage: React.FC = () => {
  const {
    tickets,
    dashboardKpis,
    agingBuckets,
    departmentMetrics,
    setSelectedAgingBucket,
    setActivePage,
    setFilters,
    setIsUploadModalOpen,
  } = useTickets();

  if (tickets.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-12 max-w-xl mx-auto mt-10 text-center">
        <div className="w-11 h-11 rounded-lg bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto">
          <Upload className="w-5 h-5" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">
          Upload Ticket Register
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Import your Excel workbook to view tickets, aging, and target dates.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#006B81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005567] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Excel
          </button>
          <button
            onClick={() => downloadSampleExcel('A')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Sample File
          </button>
        </div>
      </div>
    );
  }

  const supportAgingTotal = agingBuckets.reduce((acc, b) => acc + b.count, 0);

  const monthModuleMatrix = useMemo(() => computeMonthModuleMatrix(tickets), [tickets]);

  return (
    <div className="space-y-4">
      {/* 1. Top Row: 5 KPI Cards (Black, White & Tactive Blue) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          title="Total Tickets"
          value={dashboardKpis.totalTickets}
          icon={Ticket}
          onClick={() => {
            setFilters({ ...INITIAL_FILTERS, status: 'Open' });
            setActivePage('all-tickets');
          }}
        />

        <KpiCard
          title="Live Stoppage"
          value={dashboardKpis.liveStoppage}
          icon={AlertOctagon}
          onClick={() => setActivePage('live-monitoring')}
        />

        <KpiCard
          title="Temp Sol Given"
          value={dashboardKpis.tempSolution}
          icon={Wrench}
          onClick={() => setActivePage('live-monitoring')}
        />

        <KpiCard
          title="Yesterday Tickets"
          value={dashboardKpis.yesterdayTickets}
          icon={CalendarDays}
          onClick={() => setActivePage('daily-reports')}
          rightContent={
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tabular-nums">
              <span className="px-1.5 py-0.5 rounded bg-[#E6F3F6] text-[#006B81]">
                Open: {dashboardKpis.yesterdayOpen}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white">
                Closed: {dashboardKpis.yesterdayClosed}
              </span>
            </div>
          }
        />

        <KpiCard
          title="Overdue"
          value={dashboardKpis.overdue}
          icon={AlertTriangle}
          onClick={() => setActivePage('overdue-tickets')}
        />
      </div>

      {/* 2. Main Analytics: Department Breakdown & Action Pending Aging */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Card: Department-wise Tickets */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">
              Department-wise Tickets
            </h2>
            <button
              onClick={() => {
                setFilters({ ...INITIAL_FILTERS, status: 'Open' });
                setActivePage('all-tickets');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#006B81] hover:text-[#005567] transition-colors cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <DepartmentBarChart
            metrics={departmentMetrics}
            onDepartmentClick={dept => {
              setFilters({
                ...INITIAL_FILTERS,
                status: 'Open',
                assignedDepartment: dept,
              });
              setActivePage('all-tickets');
            }}
          />
        </div>

        {/* Right Card: Action Pending - Aging (Support Team) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">
              Action Pending - Aging (Support Team)
            </h2>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
              {supportAgingTotal} Pending
            </span>
          </div>

          <SupportAgingBarChart
            buckets={agingBuckets}
            onBucketClick={bucket => setSelectedAgingBucket(bucket)}
          />
        </div>
      </div>

      {/* 4. Month-wise Pending Tickets by Module (Month + Year concatenated) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Month-wise Pending Tickets (Module Breakdown)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pending tickets grouped by Month &amp; Year across all Modules
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
            {monthModuleMatrix.grandTotal.toLocaleString()} Pending
          </span>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900 text-white font-semibold sticky top-0 z-20">
              <tr>
                <th className="py-2.5 px-3.5 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[120px]">
                  Month - Year
                </th>
                {monthModuleMatrix.modules.map(mod => (
                  <th
                    key={mod}
                    className="py-2.5 px-3 border-r border-slate-800 whitespace-nowrap text-center"
                  >
                    {mod}
                  </th>
                ))}
                <th className="py-2.5 px-3.5 whitespace-nowrap text-center bg-[#006B81] text-white sticky right-0 z-30 min-w-[80px]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {monthModuleMatrix.rows.map(row => (
                <tr key={row.monthKey} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                  <td className="py-2.5 px-3.5 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                    {row.monthLabel}
                  </td>
                  {monthModuleMatrix.modules.map(mod => {
                    const count = row.counts[mod] || 0;
                    return (
                      <td
                        key={mod}
                        className={`py-2.5 px-3 border-r border-slate-200 text-center tabular-nums whitespace-nowrap ${
                          count > 0 ? 'font-semibold text-[#006B81]' : 'text-slate-300'
                        }`}
                      >
                        {count > 0 ? count : '—'}
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-3.5 text-center font-bold text-slate-900 bg-[#F8FCFD] border-l border-slate-200 tabular-nums sticky right-0 z-10">
                    {row.total}
                  </td>
                </tr>
              ))}
              {monthModuleMatrix.rows.length > 0 && (
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 sticky bottom-0 z-20">
                  <td className="py-2.5 px-3.5 border-r border-slate-200 whitespace-nowrap sticky left-0 z-30 bg-slate-100">
                    Total
                  </td>
                  {monthModuleMatrix.modules.map(mod => (
                    <td
                      key={mod}
                      className="py-2.5 px-3 border-r border-slate-200 text-center tabular-nums whitespace-nowrap"
                    >
                      {monthModuleMatrix.moduleTotals[mod] || 0}
                    </td>
                  ))}
                  <td className="py-2.5 px-3.5 text-center bg-[#006B81] text-white tabular-nums sticky right-0 z-30">
                    {monthModuleMatrix.grandTotal}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Month-wise Highest Pending Tickets with Module (Highlighted & Sorted Descending by Count) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Month-wise Highest Pending (Module &amp; Month)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sorted by total pending count (descending) with highest pending module highlighted per period
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
            {monthModuleMatrix.grandTotal.toLocaleString()} Pending
          </span>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900 text-white font-semibold sticky top-0 z-20">
              <tr>
                <th className="py-2.5 px-3.5 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[120px]">
                  Month - Year
                </th>
                {monthModuleMatrix.modules.map(mod => (
                  <th
                    key={mod}
                    className="py-2.5 px-3 border-r border-slate-800 whitespace-nowrap text-center"
                  >
                    {mod}
                  </th>
                ))}
                <th className="py-2.5 px-3.5 whitespace-nowrap text-center bg-[#006B81] text-white sticky right-0 z-30 min-w-[80px]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[...monthModuleMatrix.rows]
                .sort((a, b) => b.total - a.total || b.highestCount - a.highestCount)
                .map(row => (
                  <tr key={row.monthKey} className="hover:bg-[#E6F3F6]/30 transition-colors group">
                    <td className="py-2.5 px-3.5 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                      {row.monthLabel}
                    </td>
                    {monthModuleMatrix.modules.map(mod => {
                      const count = row.counts[mod] || 0;
                      const isHighest = row.highestCount > 0 && count === row.highestCount;
                      return (
                        <td
                          key={mod}
                          className={`py-2.5 px-3 border-r border-slate-200 text-center tabular-nums whitespace-nowrap ${
                            isHighest
                              ? 'bg-[#E6F3F6]'
                              : count > 0
                                ? 'text-slate-600 font-medium'
                                : 'text-slate-300'
                          }`}
                        >
                          {isHighest ? (
                            <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-md bg-[#006B81] text-white font-bold shadow-2xs">
                              {count}
                            </span>
                          ) : count > 0 ? (
                            count
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3.5 text-center font-bold text-slate-900 bg-[#F8FCFD] border-l border-slate-200 tabular-nums sticky right-0 z-10">
                      {row.total}
                    </td>
                  </tr>
                ))}
              {monthModuleMatrix.rows.length > 0 && (
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 sticky bottom-0 z-20">
                  <td className="py-2.5 px-3.5 border-r border-slate-200 whitespace-nowrap sticky left-0 z-30 bg-slate-100">
                    Total
                  </td>
                  {monthModuleMatrix.modules.map(mod => (
                    <td
                      key={mod}
                      className="py-2.5 px-3 border-r border-slate-200 text-center tabular-nums whitespace-nowrap"
                    >
                      {monthModuleMatrix.moduleTotals[mod] || 0}
                    </td>
                  ))}
                  <td className="py-2.5 px-3.5 text-center bg-[#006B81] text-white tabular-nums sticky right-0 z-30">
                    {monthModuleMatrix.grandTotal}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
