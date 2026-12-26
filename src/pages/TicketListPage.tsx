import React, { useEffect, useMemo, useState } from 'react';
import { Search, Eye, Clock, X, MousePointerClick } from 'lucide-react';
import { OpenClosedCounts } from '../components/OpenClosedCounts';
import { TablePager, usePaging } from '../components/TablePager';
import { TableSearch, TableClearButton, ticketMatches } from '../components/TableToolbar';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';
import { departmentOf, isDefectNature, natureKey, officeTime, pendingSteps } from '../utils/ticketMetrics';
import { FilterSelect } from '../components/FilterControls';
import { DepartmentPath } from '../components/DepartmentPath';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';

/** Title for a drill-down ticket list (Previous Week boxes, Action Pending / Escalation aging bars). */
export const getTicketListTitle = (b: { titleOverride?: string; scopeLabel?: string; label: string } | null): string =>
  !b ? 'Tickets' : b.titleOverride || `Action Pending (${b.scopeLabel || 'Support Team'}) – ${b.label}`;

/** Full-page ticket list that replaces the old drill-down popup. */
export const TicketListPage: React.FC = () => {
  const pageOf = usePaging();
  const { selectedAgingBucket: bucket, setSelectedTicket } = useTickets();
  const [searchTerm, setSearchTerm] = useState('');
  const [clientFilter, setClientFilter] = useState<string>('ALL');
  // Aging lists: department (when the list has more than one) and module
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  // Date-wise view (Previous Week – Tickets In): chosen day + nature
  const [selDate, setSelDate] = useState<string | null>(null);
  const [selNature, setSelNature] = useState<'all' | 'defect' | 'dataUpdate'>('all');

  useEffect(() => {
    setSearchTerm('');
    setClientFilter('ALL');
    setDeptFilter('ALL');
    setModuleFilter('ALL');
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
      // 'ALL' = donut total clicked: every day in the week
      const ymd = ymdOf(t.raisedDate);
      if (selDate === 'ALL') {
        if (ymd < bucket.dateWise!.from || ymd > bucket.dateWise!.to) return false;
      } else if (ymd !== selDate) return false;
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
    return baseTickets.filter(t =>
      (deptFilter === 'ALL' || departmentOf(t) === deptFilter) &&
      (moduleFilter === 'ALL' || t.module === moduleFilter) &&
      (!q || ticketMatches(t, q)));
  }, [bucket, baseTickets, searchTerm, deptFilter, moduleFilter]);

  // Choices with their ticket counts, highest first; each one counts within the other filter
  const choices = useMemo(() => {
    const count = (list: typeof baseTickets, nameOf: (t: (typeof baseTickets)[number]) => string, chosen: string) => {
      const map = new Map<string, number>(chosen === 'ALL' ? [] : [[chosen, 0]]);
      list.forEach(t => map.set(nameOf(t), (map.get(nameOf(t)) || 0) + 1));
      return { total: list.length, items: [...map].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
    };
    return {
      depts: count(baseTickets.filter(t => moduleFilter === 'ALL' || t.module === moduleFilter), departmentOf, deptFilter),
      modules: count(baseTickets.filter(t => deptFilter === 'ALL' || departmentOf(t) === deptFilter), t => t.module, moduleFilter),
      manyDepts: new Set(baseTickets.map(departmentOf)).size > 1,
    };
  }, [baseTickets, deptFilter, moduleFilter]);

  const shown = useMemo(
    () => (clientFilter === 'ALL' ? searched : searched.filter(t => clientKey(t.client) === clientFilter)),
    [searched, clientFilter]
  );

  if (!bucket) {
    return <EmptyState title="No tickets selected" message="Open a box or bar from the Summary Overview to see its tickets here." />;
  }

  const isAging = !bucket.titleOverride;

  const page = pageOf(shown, t => t.ticketNo);

  // Aging lists show Days Pending and Department Path right after the ticket number, so they are seen without scrolling
  const daysHead = <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Pending</th>;
  const daysCell = (days: number) => (
    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
      <span className="font-medium text-slate-700 tabular-nums">{days} Days</span>
    </td>
  );
  const noPath = Boolean(bucket.showPath) && bucket.tickets.length > 0 && !bucket.tickets.some(pendingSteps);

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
            {bucket.count} tickets{isAging ? ' pending action' : ''}{bucket.showPath && !noPath ? ' • Office time, 1 day = 8 hours' : ''} • Primary Dept:{' '}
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
                    cardsGridClassName="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-3"
                    onBucketClick={b => pickDay(b.key, 'all')}
                    onNatureClick={(b, n) => pickDay(b.key, n)}
                    onCenterClick={() => pickDay('ALL', 'all')}
                    centerActive={selDate === 'ALL'}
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
                Click <span className="font-semibold text-rose-600">Defect</span> /{' '}
                <span className="font-semibold text-[#006B81]">Data Update</span> for only those, or the total in the circle for all. Select a client on the left to see that client's dates.
              </p>
            </div>
          ) : (

        <div className="flex-1 min-w-0 w-full bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          {/* Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <TableSearch value={searchTerm} onChange={setSearchTerm} />
              <span className="text-xs font-bold text-slate-800">
                {bucket.dateWise && selDate === 'ALL'
                  ? `${bucket.label} – All dates`
                  : bucket.dateWise && selDate
                  ? `${new Date(selDate + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })}${
                      selNature === 'defect' ? ' – Defect' : selNature === 'dataUpdate' ? ' – Data Update' : ''
                    }`
                  : bucket.label}
              </span>
              <span className="text-xs text-slate-500 font-medium">({shown.length} records)</span>
              <OpenClosedCounts statuses={shown.map(t => t.status)} />
            </div>
            <div className="flex items-center gap-3 flex-wrap text-xs">
              {bucket.showPath && choices.manyDepts && (
                <FilterSelect label="Department" value={deptFilter} onChange={setDeptFilter}>
                  <option value="ALL">All Departments ({choices.depts.total})</option>
                  {choices.depts.items.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
                </FilterSelect>
              )}
              {bucket.showPath && (
                <FilterSelect label="Module" value={moduleFilter} onChange={setModuleFilter}>
                  <option value="ALL">All Modules ({choices.modules.total})</option>
                  {choices.modules.items.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
                </FilterSelect>
              )}
              <TableClearButton
                onClick={() => { setSearchTerm(''); setSelDate(null); setSelNature('all'); setDeptFilter('ALL'); setModuleFilter('ALL'); if (bucket.showPath) setClientFilter('ALL'); }}
              />
            </div>
          </div>

          {noPath && (
            <p className="px-4 py-2 border-b border-slate-200 bg-amber-50 text-xs font-medium text-amber-800">
              This Dashboard Sheet has no department path in office time, so the days are counted from the raised date. Make a new sheet with the latest skill and upload it.
            </p>
          )}

          {/* Table */}
          <div className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth">
            <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[45px]">Sl No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[45px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[140px]">Ticket No</th>
                  {bucket.showPath && daysHead}
                  {bucket.showPath && <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department Path</th>}
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                  {!bucket.showPath && daysHead}
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                  <th className="py-1.5 px-3 whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {page.rows.map((t, idx) => (
                  <tr key={`${t.ticketNo}-${idx}`} className="hover:bg-[#E6F3F6]/40 transition-colors group align-middle">
                    <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50 tabular-nums">
                      {page.start + idx + 1}
                    </td>
                    <td className="py-1 px-3 font-bold border-r border-slate-200 whitespace-nowrap sticky left-[45px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="text-[#006B81] hover:underline font-bold cursor-pointer"
                      >
                        {t.ticketNo}
                      </button>
                    </td>
                    {bucket.showPath && daysCell(t.daysPending)}
                    {bucket.showPath && (
                      <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                        <DepartmentPath path={(pendingSteps(t) || []).map(s => `${s.dept} ${officeTime(s.minutes)}`).join(' > ')} />
                      </td>
                    )}
                    <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{t.client}</td>
                    <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{bucket.showPath ? departmentOf(t) : t.department}</td>
                    <td className="py-1 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap">{t.raisedDateFormatted}</td>
                    {!bucket.showPath && daysCell(t.daysPending)}
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-1 px-3 whitespace-nowrap">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="inline-flex align-middle items-center gap-1 text-xs font-semibold text-[#006B81] hover:underline cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={bucket.showPath ? 9 : 8} className="py-8 text-center text-slate-400">No tickets found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <TablePager paged={page} />
        </div>
          )}
        </div>
      </div>
    </div>
  );
};
