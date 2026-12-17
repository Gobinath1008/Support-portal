import React, { useEffect, useMemo, useState } from 'react';
import { Search, Eye, Clock } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';

/** Title for a drill-down ticket list (Previous Week boxes, Action Pending / Escalation aging bars). */
export const getTicketListTitle = (b: { titleOverride?: string; scopeLabel?: string; label: string } | null): string =>
  !b ? 'Tickets' : b.titleOverride || `Action Pending (${b.scopeLabel || 'Support Team'}) – ${b.label}`;

/** Full-page ticket list that replaces the old drill-down popup. */
export const TicketListPage: React.FC = () => {
  const { selectedAgingBucket: bucket, setSelectedTicket } = useTickets();
  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState<string>('ALL');

  useEffect(() => {
    setSearchTerm('');
    setClientFilter('ALL');
  }, [bucket]);

  const searched = useMemo(() => {
    if (!bucket) return [];
    const q = searchTerm.toLowerCase().trim();
    if (!q) return bucket.tickets;
    return bucket.tickets.filter(
      t =>
        t.ticketNo.toLowerCase().includes(q) ||
        t.client.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  }, [bucket, searchTerm]);

  const shown = useMemo(
    () => (clientFilter === 'ALL' ? searched : searched.filter(t => clientKey(t.client) === clientFilter)),
    [searched, clientFilter]
  );

  if (!bucket) {
    return <EmptyState title="No tickets selected" message="Open a box or bar from the Dashboard to see its tickets here." />;
  }

  const isAging = !bucket.titleOverride;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
          style={{ backgroundColor: bucket.color }}
        >
          <Clock className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 truncate">{getTicketListTitle(bucket)}</h2>
          <p className="text-xs text-slate-500">
            {bucket.count} tickets{isAging ? ' pending action' : ''} • Primary Dept:{' '}
            <span className="font-semibold text-slate-700">{bucket.primaryDepartment}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <ClientSidePanel clients={searched.map(t => t.client)} selected={clientFilter} onSelect={setClientFilter} />

        <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-[#E5ECF6] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">{bucket.label}</span>
              <span className="text-[11px] text-slate-500 font-medium">({shown.length} records)</span>
            </div>
            <div className="relative w-72 max-w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search ticket, client, dept, status..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:border-[#006B81]"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[45px] text-center">Sl No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[45px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[140px]">Ticket No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Pending</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                  <th className="py-1.5 px-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {shown.map((t, idx) => (
                  <tr key={`${t.ticketNo}-${idx}`} className="hover:bg-[#E6F3F6]/40 transition-colors group align-middle">
                    <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-1 px-3 font-bold border-r border-slate-200 whitespace-nowrap sticky left-[45px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="text-[#006B81] hover:underline font-bold cursor-pointer"
                      >
                        {t.ticketNo}
                      </button>
                    </td>
                    <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{t.client}</td>
                    <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{t.department}</td>
                    <td className="py-1 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap">{t.raisedDateFormatted}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                        style={{ backgroundColor: bucket.color }}
                      >
                        {t.daysPending} Days
                      </span>
                    </td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-1 px-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#006B81] bg-[#E6F3F6] hover:bg-[#d6ebf0] transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">No tickets found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
