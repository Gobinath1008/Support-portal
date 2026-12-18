import React, { useState, useRef, useEffect, useMemo } from 'react';
import { isDefectNature, natureKey } from '../utils/ticketMetrics';
import {
  AlertTriangle,
  Download,
  Code,
  CheckSquare,
  Eye,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
  MousePointerClick,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { FilteredCountBanner } from '../components/FilteredCountBanner';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';
import { exportOverdueReportToExcel } from '../utils/excelExporter';
import { formatDateToDisplay } from '../utils/excelParser';
import { OverdueRecord } from '../types/ticket';

export const OverdueTicketsPage: React.FC = () => {
  const { overdueData, rawHeaders, setSelectedTicket, allSupportTickets } = useTickets();

  // Tickets Details has no Nature column: take Nature from Support Analysis by ticket no
  const saNature = useMemo(() => {
    const m = new Map<string, string>();
    (allSupportTickets || []).forEach(t => {
      const n = String(t.nature ?? '').trim();
      if (n) m.set(t.ticketNo.toLowerCase().trim(), n);
    });
    return m;
  }, [allSupportTickets]);
  const withNature = (r: OverdueRecord) =>
    r.ticket.nature ? r.ticket : { ...r.ticket, nature: saNature.get(r.ticket.ticketNo.toLowerCase().trim()) || '' };
  const [activeTab, setActiveTab] = useState<'dev' | 'qa'>('dev');
  const [clientFilter, setClientFilter] = useState<string>('ALL');
  // Overdue-days bucket cards (like Previous Week – Tickets In): chosen bucket + nature
  const [selBucket, setSelBucket] = useState<string | null>(null);
  const [selNature, setSelNature] = useState<'all' | 'defect' | 'dataUpdate'>('all');
  useEffect(() => {
    setClientFilter('ALL');
    setSelBucket(null);
    setSelNature('all');
  }, [activeTab]);

  const { devOverdue, qaOverdue, uniqueOverdueCount, stats } = overdueData;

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

  const handleExport = () => {
    exportOverdueReportToExcel(devOverdue, qaOverdue, rawHeaders);
  };

  const OVERDUE_BUCKETS: { key: string; label: string; test: (r: OverdueRecord) => boolean }[] = [
    { key: '1-7', label: '1–7 Days', test: r => !!r.applicableDate && r.daysOverdue <= 7 },
    { key: '8-15', label: '8–15 Days', test: r => !!r.applicableDate && r.daysOverdue >= 8 && r.daysOverdue <= 15 },
    { key: '16-30', label: '16–30 Days', test: r => !!r.applicableDate && r.daysOverdue >= 16 && r.daysOverdue <= 30 },
    { key: '31-60', label: '31–60 Days', test: r => !!r.applicableDate && r.daysOverdue >= 31 && r.daysOverdue <= 60 },
    { key: '60+', label: '60+ Days', test: r => !!r.applicableDate && r.daysOverdue > 60 },
    { key: 'none', label: 'No Publish Date', test: r => !r.applicableDate },
  ];
  const OVERDUE_COLORS: Record<string, string> = {
    '1-7': '#38BDF8', '8-15': '#0284C7', '16-30': '#006B81', '31-60': '#0F766E', '60+': '#0F172A', none: '#94A3B8',
  };
  const natureMatch = (r: OverdueRecord, n: 'all' | 'defect' | 'dataUpdate') =>
    n === 'all' ? true : n === 'defect' ? isDefectNature(withNature(r)) : natureKey(withNature(r)) === 'data update';

  const renderOverdueTable = (records: OverdueRecord[], label: string) => {
    if (records.length === 0) {
      return (
        <EmptyState
          title={`No ${label} overdue tickets`}
          message={`Great news! There are currently zero ${label} milestones past their target date.`}
        />
      );
    }

    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
        {/* Table Top Navigation & Easy Scroll Toolbar */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800">
              {label} Overdue – {OVERDUE_BUCKETS.find(b => b.key === selBucket)?.label}
              {selNature === 'defect' ? ' – Defect' : selNature === 'dataUpdate' ? ' – Data Update' : ''}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              ({records.length} records)
            </span>
            <button
              type="button"
              onClick={() => { setSelBucket(null); setSelNature('all'); }}
              title="Back to overdue days"
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-semibold text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-3 h-3" /> Clear
            </button>
          </div>

          {/* Easy Horizontal Scroll Controls */}
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl shadow-2xs">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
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
          <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
            <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
              <tr>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[50px]">
                  Sl No
                </th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[50px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[150px]">
                  Ticket No
                </th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Target Date</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Overdue</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                <th className="py-1.5 px-3 whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {records.map((r, idx) => (
                <tr key={`${r.ticket.ticketNo}-${r.milestoneType}-${idx}`} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                  <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                    {idx + 1}
                  </td>
                  <td className="py-1 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-[50px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                    <button
                      onClick={() => setSelectedTicket(r.ticket)}
                      className="text-[#006B81] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                    >
                      {r.ticket.ticketNo}
                    </button>
                  </td>
                  <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                    {r.ticket.client}
                  </td>
                  <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                    {r.ticket.department}
                  </td>
                  <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                    {r.ticket.module}
                  </td>
                  <td className="py-1 px-3 whitespace-nowrap border-r border-slate-200">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-800">
                        {formatDateToDisplay(r.applicableDate)}
                      </span>
                      {r.isRevised && (
                        <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-[#E6F3F6] text-[#006B81] border border-[#006B81]/30">
                          Revised
                        </span>
                      )}
                    </div>
                    {r.isRevised && r.originalTargetDate && (
                      <span className="text-xs text-slate-400 block line-through">
                        Orig: {formatDateToDisplay(r.originalTargetDate)}
                      </span>
                    )}
                  </td>
                  <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-900 text-white">
                      <AlertTriangle className="w-3 h-3 text-[#38BDF8]" />
                      {r.applicableDate ? `${r.daysOverdue} Days Overdue` : 'No Publish Date'}
                    </span>
                  </td>
                  <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                    <StatusBadge status={r.ticket.status} />
                  </td>
                  <td className="py-1 px-3 whitespace-nowrap">
                    <button
                      onClick={() => setSelectedTicket(r.ticket)}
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
    );
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('dev')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'dev'
              ? 'bg-[#006B81] text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Code className="w-4 h-4" />
          <span>Development Overdue ({devOverdue.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('qa')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'qa'
              ? 'bg-[#006B81] text-white'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>QA Overdue ({qaOverdue.length})</span>
        </button>
      </div>

      {/* Client panel + overdue-days cards + table (table after a card is clicked) */}
      {(() => {
        const tabRecords = activeTab === 'dev' ? devOverdue : qaOverdue;
        const label = activeTab === 'dev' ? 'Development' : 'QA';
        if (tabRecords.length === 0) return renderOverdueTable(tabRecords, label);
        const byClient = clientFilter === 'ALL' ? tabRecords : tabRecords.filter(r => clientKey(r.ticket.client) === clientFilter);
        const cards = OVERDUE_BUCKETS.map(b => {
          const list = byClient.filter(b.test);
          return {
            ...b,
            total: list.length,
            defect: list.filter(r => natureMatch(r, 'defect')).length,
            dataUpdate: list.filter(r => natureMatch(r, 'dataUpdate')).length,
          };
        }).filter(c => c.key !== 'none' || tabRecords.some(r => !r.applicableDate));
        const bucket = OVERDUE_BUCKETS.find(b => b.key === selBucket);
        const shown = bucket ? byClient.filter(r => bucket.test(r) && natureMatch(r, selNature)) : [];
        const pick = (key: string, n: 'all' | 'defect' | 'dataUpdate') => { setSelBucket(key); setSelNature(n); };
        return (
          <div className="flex flex-col lg:flex-row gap-4 items-start">
            <ClientSidePanel
              clients={tabRecords.map(r => r.ticket.client)}
              selected={clientFilter}
              onSelect={c => {
                // "All Clients" clicked again = back to the cards view
                if (c === 'ALL' && clientFilter === 'ALL') { setSelBucket(null); setSelNature('all'); }
                setClientFilter(c);
              }}
            />
            <div className="flex-1 min-w-0 w-full space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="text-base font-bold text-slate-900 truncate">
                      {label} Overdue – {clientFilter === 'ALL' ? 'All Clients' : clientFilter}
                    </h2>
                    <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">(days past target date)</span>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums shrink-0">
                    {byClient.length} Tickets
                  </span>
                </div>
                <SupportAgingBarChart
                  buckets={cards.map(c => ({
                    ...c,
                    count: c.total,
                    sharePercent: byClient.length > 0 ? Math.round((c.total / byClient.length) * 100) : 0,
                  }))}
                  colors={cards.map(c => OVERDUE_COLORS[c.key])}
                  centerLabel="Overdue"
                  activeLabel={bucket?.label ?? null}
                  activeNature={selNature}
                  cardsGridClassName="grid grid-cols-2 md:grid-cols-3 gap-3"
                  onBucketClick={c => pick(c.key, 'all')}
                  onNatureClick={(c, n) => pick(c.key, n)}
                />
              </div>

              {!bucket ? (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 flex flex-col items-center justify-center text-center gap-1.5">
                  <MousePointerClick className="w-6 h-6 text-[#006B81]" />
                  <p className="text-sm font-semibold text-slate-800">Click an overdue box to see its tickets</p>
                  <p className="text-xs text-slate-500">
                    Click <span className="font-semibold text-rose-600">Def</span> /{' '}
                    <span className="font-semibold text-[#006B81]">Dt.Uptd</span> for only those. Select a client on the left to see that client's overdue.
                  </p>
                </div>
              ) : (
                renderOverdueTable(shown, label)
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
