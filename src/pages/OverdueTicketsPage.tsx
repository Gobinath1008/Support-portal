import React, { useState, useRef, useEffect } from 'react';
import {
  AlertTriangle,
  Download,
  Code,
  CheckSquare,
  Eye,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { FilteredCountBanner } from '../components/FilteredCountBanner';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';
import { exportOverdueReportToExcel } from '../utils/excelExporter';
import { formatDateToDisplay } from '../utils/excelParser';
import { OverdueRecord } from '../types/ticket';

export const OverdueTicketsPage: React.FC = () => {
  const { overdueData, rawHeaders, setSelectedTicket } = useTickets();
  const [activeTab, setActiveTab] = useState<'dev' | 'qa'>('dev');
  const [clientFilter, setClientFilter] = useState<string>('ALL');
  useEffect(() => { setClientFilter('ALL'); }, [activeTab]);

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
      <div className="bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden flex flex-col justify-between">
        {/* Table Top Navigation & Easy Scroll Toolbar */}
        <div className="px-4 py-2.5 bg-slate-50 border-b border-[#E5ECF6] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800">
              {label} Overdue Register
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              ({records.length} records)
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
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Target Date</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Overdue</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                <th className="py-1.5 px-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {records.map((r, idx) => (
                <tr key={`${r.ticket.ticketNo}-${r.milestoneType}-${idx}`} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                  <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                    {r.ticket.slNo || idx + 1}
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
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#E6F3F6] text-[#006B81] border border-[#006B81]/30">
                          Revised
                        </span>
                      )}
                    </div>
                    {r.isRevised && r.originalTargetDate && (
                      <span className="text-[10px] text-slate-400 block line-through">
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
                  <td className="py-1 px-3 text-right whitespace-nowrap">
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
      {/* Header Overview Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#006B81]" />
            <h2 className="text-lg font-bold text-slate-900">Milestone SLA Tracking</h2>
          </div>
          <p className="text-xs text-slate-500 max-w-xl">
            Tickets Details Publish Date (&lt; Today, blank, or #N/A), excluding Client - Need Clarification, Delivery Hold, Delivery - To be Verified, Support Solved, and Support Closed.
          </p>
          <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
            Source: {stats.sourceCount} • Status Excluded: {stats.statusExcludedCount} • Future/Today Publish Date: {stats.futurePublishDateCount}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#38BDF8]" />
            <span>{uniqueOverdueCount} Unique Overdue Tickets</span>
          </div>
        </div>
      </div>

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

      {/* Client panel + Tab Content */}
      {(() => {
        const tabRecords = activeTab === 'dev' ? devOverdue : qaOverdue;
        const shown = clientFilter === 'ALL' ? tabRecords : tabRecords.filter(r => clientKey(r.ticket.client) === clientFilter);
        return (
          <div className="flex flex-col lg:flex-row gap-4 items-start">
            <ClientSidePanel clients={tabRecords.map(r => r.ticket.client)} selected={clientFilter} onSelect={setClientFilter} />
            <div className="flex-1 min-w-0 w-full">
              {renderOverdueTable(shown, activeTab === 'dev' ? 'Development' : 'QA')}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
