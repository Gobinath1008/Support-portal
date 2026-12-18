import React, { useEffect, useMemo, useState } from 'react';
import { Search, Eye, Clock, X, MousePointerClick } from 'lucide-react';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';
import { isDefectNature, natureKey } from '../utils/ticketMetrics';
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
  // Date-wise view (Previous Week – Tickets In): chosen day + nature
  const [selDate, setSelDate] = useState<string | null>(null);
  const [selNature, setSelNature] = useState<'all' | 'defect' | 'dataUpdate'>('all');

  useEffect(() => {
    setSearchTerm('');
    setClientFilter('ALL');
    setSelDate(null);
    setSelNature('all');
  }, [bucket]);

  const ymdOf = (d: Date | null | undefined) =>
    d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';

  // One card per day in the range (days with no tickets included)
  const dayCards = useMemo(() => {
    if (!bucket?.dateWise) return [];
    const [fy, fm, fd] = bucket.dateWise.from.split('-').map(Number);
    const [ty, tm, td] = bucket.dateWise.to.split('-').map(Number);
    const cards: { ymd: string; date: Date; total: number; defect: number; dataUpdate: number }[] = [];
    const scope = clientFilter === 'ALL' ? bucket.tickets : bucket.tickets.filter(t => clientKey(t.client) === clientFilter);
    for (let d = new Date(fy, fm - 1, fd); d <= new Date(ty, tm - 1, td); d.setDate(d.getDate() + 1)) {
      const key = ymdOf(d);
      const dayTickets = scope.filter(t => ymdOf(t.raisedDate) === key);
      cards.push({
        ymd: key,
        date: new Date(d),
        total: dayTickets.length,
        defect: dayTickets.filter(isDefectNature).length,
        dataUpdate: dayTickets.filter(t => natureKey(t) === 'data update').length,
      });
    }
    return cards;
  }, [bucket, clientFilter]);

  // Tickets the table works on: all, or the chosen day / nature in date-wise view
  const baseTickets = useMemo(() => {
    if (!bucket) return [];
    if (!bucket.dateWise) return bucket.tickets;
    if (!selDate) return [];
    return bucket.tickets.filter(t => {
      if (ymdOf(t.raisedDate) !== selDate) return false;
      if (selNature === 'defect') return isDefectNature(t);
      if (selNature === 'dataUpdate') return natureKey(t) === 'data update';
      return true;
    });
  }, [bucket, selDate, selNature]);

  const pickDay = (ymd: string, nature: 'all' | 'defect' | 'dataUpdate') => {
    setSelDate(ymd);
    setSelNature(nature);
  };

  const searched = useMemo(() => {
    if (!bucket) return [];
    const q = searchTerm.toLowerCase().trim();
    if (!q) return baseTickets;
    return baseTickets.filter(
      t =>
        t.ticketNo.toLowerCase().includes(q) ||
        t.client.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
    );
  }, [bucket, baseTickets, searchTerm]);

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
        {/* Client-wise counts (like Total Tickets). Date-wise view: always the whole week's clients */}
        <ClientSidePanel
          clients={(bucket.dateWise ? bucket.tickets : searched).map(t => t.client)}
          selected={clientFilter}
          onSelect={c => {
            // Date-wise: "All Clients" clicked again = back to the full week view
            if (bucket.dateWise && c === 'ALL' && clientFilter === 'ALL') {
              setSelDate(null);
              setSelNature('all');
            }
            setClientFilter(c);
          }}
        />

        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Date-wise cards: raised tickets per day with Defect / Data Update; click to see the tickets */}
          {bucket.dateWise && (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    Date-wise – {clientFilter === 'ALL' ? 'All Clients' : clientFilter}
                  </h2>
                  <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">(by Raised Date)</span>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums shrink-0">
                  {dayCards.reduce((n, c) => n + c.total, 0)} Tickets
                </span>
              </div>
              {(() => {
                const total = dayCards.reduce((n, c) => n + c.total, 0);
                const DAY_COLORS = ['#94A3B8', '#38BDF8', '#0284C7', '#006B81', '#0F766E', '#334155', '#0F172A', '#64748B'];
                const buckets = dayCards.map(c => ({
                  key: c.ymd,
                  label: c.date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
                  count: c.total,
                  sharePercent: total > 0 ? Math.round((c.total / total) * 100) : 0,
                  defect: c.defect,
                  dataUpdate: c.dataUpdate,
                }));
                const active = buckets.find(b => b.key === selDate);
                return (
                  <SupportAgingBarChart
                    buckets={buckets}
                    colors={DAY_COLORS}
                    centerLabel="Tickets"
                    activeLabel={active?.label ?? null}
                    activeNature={selNature}
                    cardsGridClassName="grid grid-cols-2 md:grid-cols-4 gap-3"
                    onBucketClick={b => pickDay(b.key, 'all')}
                    onNatureClick={(b, n) => pickDay(b.key, n)}
                  />
                );
              })()}
            </div>
          )}

          {bucket.dateWise && !selDate ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 flex flex-col items-center justify-center text-center gap-1.5">
              <MousePointerClick className="w-6 h-6 text-[#006B81]" />
              <p className="text-sm font-semibold text-slate-800">Click a date box to see its tickets</p>
              <p className="text-xs text-slate-500">
                Click <span className="font-semibold text-rose-600">Def</span> /{' '}
                <span className="font-semibold text-[#006B81]">Dt.Uptd</span> for only those. Select a client on the left to see that client's dates.
              </p>
            </div>
          ) : (

        <div className="flex-1 min-w-0 w-full bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                {bucket.dateWise && selDate
                  ? `${new Date(selDate + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })}${
                      selNature === 'defect' ? ' – Defect' : selNature === 'dataUpdate' ? ' – Data Update' : ''
                    }`
                  : bucket.label}
              </span>
              <span className="text-xs text-slate-500 font-medium">({shown.length} records)</span>
              {bucket.dateWise && selDate && (
                <button
                  type="button"
                  onClick={() => { setSelDate(null); setSelNature('all'); }}
                  title="Back to dates"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-semibold text-slate-500 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              )}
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
            <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[45px]">Sl No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[45px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[140px]">Ticket No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Pending</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                  <th className="py-1.5 px-3 whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {shown.map((t, idx) => (
                  <tr key={`${t.ticketNo}-${idx}`} className="hover:bg-[#E6F3F6]/40 transition-colors group align-middle">
                    <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50 tabular-nums">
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
                        className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold text-white"
                        style={{ backgroundColor: bucket.color }}
                      >
                        {t.daysPending} Days
                      </span>
                    </td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-1 px-3 whitespace-nowrap">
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
          )}
        </div>
      </div>
    </div>
  );
};
