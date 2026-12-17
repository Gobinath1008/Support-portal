import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  const { tickets, dailyReportTickets, rawHeaders, setSelectedTicket } = useTickets();

  const reportSourceTickets = useMemo(() => {
    if (!dailyReportTickets || dailyReportTickets.length === 0) return tickets;
    const map = new Map<string, typeof tickets[number]>();
    tickets.forEach(t => map.set(t.ticketNo.toLowerCase().trim(), t));
    dailyReportTickets.forEach(t => {
      const key = t.ticketNo.toLowerCase().trim();
      if (!map.has(key)) {
        map.set(key, t);
      }
    });
    return Array.from(map.values());
  }, [tickets, dailyReportTickets]);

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
      <div className="bg-white rounded-2xl border border-[#E5ECF6] p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Quick Toggles */}
        <div className="flex items-center gap-2">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 text-xs font-semibold">
            <button
              onClick={() => setDateMode('today')}
              className={`px-4 py-2 rounded-lg transition-all ${
                dateMode === 'today'
                  ? 'bg-white text-[#1D63ED] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Today
            </button>
            <button
              onClick={() => setDateMode('yesterday')}
              className={`px-4 py-2 rounded-lg transition-all ${
                dateMode === 'yesterday'
                  ? 'bg-white text-[#1D63ED] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Yesterday
            </button>
            <button
              onClick={() => setDateMode('custom')}
              className={`px-4 py-2 rounded-lg transition-all ${
                dateMode === 'custom'
                  ? 'bg-white text-[#1D63ED] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custom Date
            </button>
          </div>

          {dateMode === 'custom' && (
            <input
              type="date"
              value={customDate}
              onChange={e => setCustomDate(e.target.value)}
              className="py-1.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800"
            />
          )}
        </div>

        {/* Selected Date Notice */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 bg-[#E6F3F6] border border-[#006B81]/30 px-3.5 py-2 rounded-xl">
            <CalendarDays className="w-4 h-4 text-[#006B81]" />
            <span>Reporting Date: {dateLabel}</span>
          </div>
        </div>
      </div>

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
          <div className="text-[11px] text-slate-400 mt-1">Logged on {dateLabel}</div>
        </div>

        {/* Pending / Open (Clickable) */}
        <div
          onClick={() => setStatusFilter(prev => (prev === 'OPEN' ? 'ALL' : 'OPEN'))}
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
          <div className="text-[11px] text-slate-400 mt-1">
            {statusFilter === 'OPEN' ? 'Showing Open only (click to reset)' : 'Click to view Open tickets'}
          </div>
        </div>

        {/* Resolved / Closed (Clickable) */}
        <div
          onClick={() => setStatusFilter(prev => (prev === 'CLOSED' ? 'ALL' : 'CLOSED'))}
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
          <div className="text-[11px] text-slate-400 mt-1">
            {statusFilter === 'CLOSED' ? 'Showing Closed only (click to reset)' : 'Click to view Closed tickets'}
          </div>
        </div>

        {/* Reopened */}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1 mb-1">
            <RotateCcw className="w-3.5 h-3.5 text-[#006B81]" /> Reopened
          </div>
          <div className="text-2xl font-bold text-slate-900">{report.reopened}</div>
          <div className="text-[11px] text-slate-400 mt-1">Repeated incidents</div>
        </div>
      </div>

      {/* Client panel + Ticket Table or Empty State */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
      <ClientSidePanel clients={statusTickets.map(t => t.client)} selected={clientFilter} onSelect={setClientFilter} />
      <div className="flex-1 min-w-0 w-full">
      {displayedTickets.length > 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden flex flex-col justify-between">
          {/* Table Top Navigation & Easy Scroll Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-[#E5ECF6] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                Tickets Raised on {dateLabel}
                {statusFilter === 'OPEN' ? ' (Open)' : statusFilter === 'CLOSED' ? ' (Closed)' : ''}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                ({displayedTickets.length} records)
              </span>
            </div>

            {/* Easy Horizontal Scroll Controls */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">
                Quick Scroll:
              </span>
              <button
                onClick={() => scrollToPosition(0)}
                title="Scroll to beginning"
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Start
              </button>
              <button
                onClick={() => scrollHorizontally(-350)}
                title="Scroll left"
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => scrollHorizontally(350)}
                title="Scroll right"
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={tableContainerRef}
            className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth"
          >
            <table className="w-full text-left text-xs border-collapse">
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
                  <th className="py-1.5 px-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {displayedTickets.map((t, idx) => (
                  <tr key={t.ticketNo} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                    <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                      {t.slNo || idx + 1}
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
                    <td className="py-1 px-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#006B81] bg-[#E6F3F6] hover:bg-[#d6ebf0] transition-colors cursor-pointer"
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
