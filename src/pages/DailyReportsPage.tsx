import React, { useState, useMemo, useRef, useEffect } from 'react';
import { OpenClosedCounts } from '../components/OpenClosedCounts';
import { TablePager, usePaging } from '../components/TablePager';
import { TableSearch, TableClearButton, ticketMatches } from '../components/TableToolbar';
import {
  CalendarDays,
  Download,
  Eye,
  AlertCircle,
  Clock,
  CheckCircle2,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { PriorityBadge } from '../components/PriorityBadge';
import { EmptyState } from '../components/EmptyState';
import { FilterBox, FilterDate, FilterSelect } from '../components/FilterControls';
import { FilteredCountBanner } from '../components/FilteredCountBanner';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';
import {
  getTodayMidnight,
  getYesterdayMidnight,
  computeDailyReport,
} from '../utils/ticketMetrics';
import { exportDailyReportToExcel } from '../utils/excelExporter';
import { formatDateToDisplay, formatDateToYMD } from '../utils/excelParser';

export const DailyReportsPage: React.FC = () => {
  const pageOf = usePaging();
  const { tickets, dailyReportTickets, allSupportTickets, rawHeaders, setSelectedTicket } = useTickets();

  // Every ticket of the sheet, open and closed. Support Analysis (all dates) fills in the closed tickets
  // that the open list and the last-days list do not have.
  const reportSourceTickets = useMemo(() => {
    const map = new Map<string, typeof tickets[number]>();
    [tickets, dailyReportTickets, allSupportTickets].forEach(list =>
      (list || []).forEach(t => {
        const key = t.ticketNo.toLowerCase().trim();
        if (!map.has(key)) map.set(key, t);
      })
    );
    return Array.from(map.values());
  }, [tickets, dailyReportTickets, allSupportTickets]);

  const [dateMode, setDateMode] = useState<'today' | 'yesterday' | 'custom'>('yesterday');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'CLOSED'>('ALL');
  const [customDate, setCustomDate] = useState<string>(() => {
    const y = getYesterdayMidnight();
    return formatDateToYMD(y);
  });

  const selectedDate = useMemo(() => {
    if (dateMode === 'today') return getTodayMidnight();
    if (dateMode === 'yesterday') return getYesterdayMidnight();
    if (customDate) {
      const parts = customDate.split('-');
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 0, 0, 0, 0);
    }
    return getYesterdayMidnight();
  }, [dateMode, customDate]);

  const report = useMemo(() => {
    return computeDailyReport(reportSourceTickets, selectedDate);
  }, [reportSourceTickets, selectedDate]);

  // Status-filtered tickets (scope for the client panel)
  const statusTickets = useMemo(() => {
    if (statusFilter === 'ALL') return report.tickets;
    return report.tickets.filter(t => {
      const s = (t.status || '').toLowerCase().trim();
      const isClosed = s === 'resolved' || s === 'closed' || s === 'close' || s === 'completed';
      return statusFilter === 'CLOSED' ? isClosed : !isClosed;
    });
  }, [report.tickets, statusFilter]);

  const [clientFilter, setClientFilter] = useState<string>('ALL');
  useEffect(() => { setClientFilter('ALL'); }, [selectedDate]);

  const displayedTickets = useMemo(
    () => (clientFilter === 'ALL' ? statusTickets : statusTickets.filter(t => clientKey(t.client) === clientFilter)),
    [statusTickets, clientFilter]
  );

  const [tableSearch, setTableSearch] = useState('');
  const tableRows = useMemo(() => {
    const q = tableSearch.toLowerCase().trim();
    return q ? displayedTickets.filter(t => ticketMatches(t, q)) : displayedTickets;
  }, [displayedTickets, tableSearch]);

  const dateLabel = formatDateToDisplay(selectedDate);

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const scrollHorizontally = (delta: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  const scrollToPosition = (left: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTo({ left, behavior: 'smooth' });
    }
  };

  const page = pageOf(tableRows, t => t.ticketNo);

  return (
    <div className="space-y-6">
      {/* Filtered Count Banner */}
      <FilteredCountBanner
        filteredCount={displayedTickets.length}
        totalCount={reportSourceTickets.length}
        noun="tickets"
        chips={[
          { label: 'Date', value: dateLabel },
          ...(statusFilter !== 'ALL'
            ? [{
                label: 'Status',
                value: statusFilter === 'OPEN' ? 'Open / Pending' : 'Resolved / Closed',
                onRemove: () => setStatusFilter('ALL'),
              }]
            : []),
          ...(clientFilter !== 'ALL'
            ? [{ label: 'Client', value: clientFilter, onRemove: () => setClientFilter('ALL') }]
            : []),
        ]}
        onClearAll={statusFilter !== 'ALL' || clientFilter !== 'ALL' ? () => { setStatusFilter('ALL'); setClientFilter('ALL'); } : undefined}
      />

      {/* Date Switcher & Export Header */}
      <FilterBox right={<span className="text-slate-500 font-medium">Reporting Date: {dateLabel}</span>}>
        <FilterSelect
          label="Report Date"
          icon={<CalendarDays className="w-4 h-4 text-[#006B81]" />}
          value={dateMode}
          onChange={v => setDateMode(v as typeof dateMode)}
        >
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="custom">Custom Date</option>
        </FilterSelect>
        {dateMode === 'custom' && <FilterDate label="Date" value={customDate} onChange={setCustomDate} />}
      </FilterBox>

      {/* 4 Summary KPIs Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Raised */}
        <div
          onClick={() => setStatusFilter('ALL')}
          className={`bg-white rounded-xl border p-5 cursor-pointer transition-all ${
            statusFilter === 'ALL'
              ? 'border-[#006B81] ring-2 ring-[#006B81]/15'
              : 'border-slate-200 hover:border-[#006B81]/50'
          }`}
        >
          <div className="text-xs font-semibold text-slate-500 mb-1">Total Raised</div>
          <div className="text-2xl font-bold text-slate-900">{report.totalRaised}</div>
          <div className="text-xs text-slate-400 mt-1">Logged on {dateLabel}</div>
        </div>

        {/* Pending / Open (Clickable) */}
        <div
          onClick={() => setStatusFilter('OPEN')}
          title="Click to filter Open / Pending tickets"
          className={`rounded-xl border p-5 cursor-pointer transition-all ${
            statusFilter === 'OPEN'
              ? 'bg-[#E6F3F6]/50 border-[#006B81] ring-2 ring-[#006B81]/20'
              : 'bg-white border-slate-200 hover:border-[#006B81]'
          }`}
        >
          <div className="text-xs font-semibold text-[#006B81] flex items-center gap-1 mb-1">
            <Clock className="w-3.5 h-3.5" /> Pending Support
          </div>
          <div className="text-2xl font-bold text-[#006B81]">{report.pending}</div>
          <div className="text-xs text-slate-400 mt-1">
            {statusFilter === 'OPEN' ? 'Showing Open only (click to reset)' : 'Click to view Open tickets'}
          </div>
        </div>

        {/* Resolved / Closed (Clickable) */}
        <div
          onClick={() => setStatusFilter('CLOSED')}
          title="Click to filter Resolved / Closed tickets"
          className={`rounded-xl border p-5 cursor-pointer transition-all ${
            statusFilter === 'CLOSED'
              ? 'bg-slate-100 border-slate-900 ring-2 ring-slate-900/15'
              : 'bg-white border-slate-200 hover:border-slate-900'
          }`}
        >
          <div className="text-xs font-semibold text-[#006B81] flex items-center gap-1 mb-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Resolved / Closed
          </div>
          <div className="text-2xl font-bold text-slate-900">{report.resolved}</div>
          <div className="text-xs text-slate-400 mt-1">
            {statusFilter === 'CLOSED' ? 'Showing Closed only (click to reset)' : 'Click to view Closed tickets'}
          </div>
        </div>

        {/* Reopened */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1 mb-1">
            <RotateCcw className="w-3.5 h-3.5 text-[#006B81]" /> Reopened
          </div>
          <div className="text-2xl font-bold text-slate-900">{report.reopened}</div>
          <div className="text-xs text-slate-400 mt-1">Repeated incidents</div>
        </div>
      </div>

      {/* Client panel + Ticket Table or Empty State */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
      <ClientSidePanel clients={statusTickets.map(t => t.client)} selected={clientFilter} onSelect={setClientFilter} />
      <div className="flex-1 min-w-0 w-full">
      {displayedTickets.length > 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
          {/* Table Top Navigation & Easy Scroll Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <TableSearch value={tableSearch} onChange={setTableSearch} />
              <span className="text-xs font-bold text-slate-800">
                Tickets Raised on {dateLabel}
                {statusFilter === 'OPEN' ? ' (Open)' : statusFilter === 'CLOSED' ? ' (Closed)' : ''}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                ({tableRows.length} records)
              </span>
              <OpenClosedCounts statuses={tableRows.map(t => t.status)} />
            </div>
            <TableClearButton onClick={() => { setTableSearch(''); setStatusFilter('ALL'); setClientFilter('ALL'); }} />

          </div>

          <div
            ref={tableContainerRef}
            className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth"
          >
            <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[50px]">
                    Sl No
                  </th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[50px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[150px]">
                    Ticket No
                  </th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Priority</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                  <th className="py-1.5 px-3 whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {tableRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">No tickets match your search.</td>
                  </tr>
                )}
                {page.rows.map((t, idx) => (
                  <tr key={t.ticketNo} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                    <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                      {page.start + idx + 1}
                    </td>
                    <td className="py-1 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-[50px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="text-[#006B81] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                      >
                        {t.ticketNo}
                      </button>
                    </td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-1 px-3 font-medium text-slate-700 border-r border-slate-200 whitespace-nowrap">{t.department}</td>
                    <td className="py-1 px-3 text-slate-700 border-r border-slate-200 whitespace-nowrap">{t.client}</td>
                    <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{t.module}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-1 px-3 whitespace-nowrap">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="inline-flex align-middle items-center gap-1 text-xs font-semibold text-[#006B81] hover:underline cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePager paged={page} />
        </div>
      ) : (
        <EmptyState
          title={`No tickets raised on ${dateLabel}`}
          message="No ticket records match this specific Raised Date in the uploaded Excel sheet. Please select a different date or verify the date values in your source register."
        />
      )}
      </div>
      </div>
    </div>
  );
};
