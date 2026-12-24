import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, CheckCircle2, Timer, Upload } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';
import { KpiCard } from '../components/KpiCard';
import { OpenClosedCounts } from '../components/OpenClosedCounts';
import { TableClearButton, TableSearch } from '../components/TableToolbar';
import { loadTempSolData, TEMP_SOL_EVENT, TempSolData, TempSolRow } from '../utils/tempSolAnalysis';

type LimitFilter = 'ALL' | 'ABOVE' | 'WITHIN';

const showTime = (m: number | null) => (m === null ? '—' : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`);
const inLimit = (r: TempSolRow, f: LimitFilter) => f === 'ALL' || (f === 'ABOVE') === r.above6;
const average = (rows: TempSolRow[]) => (rows.length ? Math.round(rows.reduce((sum, r) => sum + r.minutes, 0) / rows.length) : null);

const HEADERS = ['Client', 'Module', 'Time Taken', 'Live Stoppage', 'Temp Solution', 'Before Dept', 'First Dept', 'Dept to Temp Sol', 'Raise to Dept', 'Raised', 'Current Dept', 'Ticket Status', 'Priority', 'Department Path', 'Detail'];

export const TempSolAnalysisPage: React.FC = () => {
  const { setIsUploadModalOpen, allSupportTickets, tickets, setSelectedTicket } = useTickets();
  const [data, setData] = useState<TempSolData | null>(() => loadTempSolData());
  const [limit, setLimit] = useState<LimitFilter>('ALL');
  const [client, setClient] = useState('ALL');
  const [module, setModule] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const refresh = () => setData(loadTempSolData());
    window.addEventListener(TEMP_SOL_EVENT, refresh);
    return () => window.removeEventListener(TEMP_SOL_EVENT, refresh);
  }, []);

  const rows = useMemo(() => data?.rows ?? [], [data]);
  const inScope = useMemo(() => rows.filter(r => inLimit(r, limit)), [rows, limit]);
  const ofClient = useMemo(() => inScope.filter(r => client === 'ALL' || clientKey(r.client) === client), [inScope, client]);

  const modules = useMemo(() => {
    const map = new Map<string, TempSolRow[]>();
    ofClient.forEach(r => map.set(r.module, [...(map.get(r.module) || []), r]));
    return [...map.entries()].map(([name, list]) => ({ name, list })).sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name));
  }, [ofClient]);

  const shown = useMemo(() => {
    const q = search.toLowerCase().trim();
    return ofClient.filter(r => {
      if (module !== 'ALL' && r.module !== module) return false;
      return !q || [r.ticketNo, r.client, r.module, r.iopCode, r.department, r.ticketStatus, r.path, r.detail].some(v => v.toLowerCase().includes(q));
    });
  }, [ofClient, module, search]);

  const ticketByNo = useMemo(() => new Map([...allSupportTickets, ...tickets].map(t => [t.ticketNo.toLowerCase().trim(), t])), [allSupportTickets, tickets]);

  // A new card or client starts again from all modules
  const chooseLimit = (f: LimitFilter) => { setLimit(f); setClient('ALL'); setModule('ALL'); };
  const chooseClient = (c: string) => { setClient(c); setModule('ALL'); };

  if (!data) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto mb-4 border border-[#006B81]/20">
          <Timer className="w-8 h-8" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Temp Sol Analysis Found</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
          Upload a new Dashboard Sheet. It must have the "Temp Sol Analysis" tab.
        </p>
        <button
          onClick={() => setIsUploadModalOpen(true)}
          className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#006B81] hover:bg-[#005567] cursor-pointer inline-flex items-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" /> Upload Dashboard Sheet
        </button>
      </div>
    );
  }

  const cards = [
    { key: 'ALL' as const, title: 'Total Tickets (Temp Solution Given)', icon: Timer },
    { key: 'WITHIN' as const, title: 'Within 6 Hours', icon: CheckCircle2 },
    { key: 'ABOVE' as const, title: 'Above 6 Hours', icon: AlarmClock },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {cards.map(c => {
          const list = rows.filter(r => inLimit(r, c.key));
          return (
            <KpiCard
              key={c.key}
              title={c.title}
              value={list.length}
              icon={c.icon}
              onClick={() => chooseLimit(c.key)}
              className={limit === c.key ? '!border-[#006B81]' : ''}
              rightContent={
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums whitespace-nowrap">
                  Average: {showTime(average(list))}
                </span>
              }
            />
          );
        })}
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <ClientSidePanel clients={inScope.map(r => r.client)} selected={client} onSelect={chooseClient} />

        <div className="flex-1 min-w-0 w-full space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900 truncate">Module-wise – {client === 'ALL' ? 'All Clients' : client}</h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums shrink-0">
                {ofClient.length} Tickets
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {modules.map(m => (
                <button
                  type="button"
                  key={m.name}
                  aria-pressed={module === m.name}
                  title={module === m.name ? 'Click to see all modules' : `Click to see the ${m.name} tickets`}
                  onClick={() => setModule(module === m.name ? 'ALL' : m.name)}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    module === m.name ? 'border-[#006B81] bg-[#E6F3F6]/60' : 'border-slate-200 hover:border-[#006B81]'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800 truncate">{m.name}</span>
                    <span className="text-lg font-bold text-slate-900 leading-none tabular-nums">{m.list.length}</span>
                  </span>
                  <span className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
                    <span>Above 6 h: <span className="font-bold text-rose-700">{m.list.filter(r => r.above6).length}</span></span>
                    <span>Average: <span className="font-bold text-slate-700">{showTime(average(m.list))}</span></span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <TableSearch value={search} onChange={setSearch} placeholder="Search ticket, client, module, status..." />
                <span className="text-xs font-bold text-slate-800">
                  {module === 'ALL' ? 'All Modules' : module}{client !== 'ALL' ? ` – ${client}` : ''}
                </span>
                <span className="text-xs text-slate-500 font-medium">({shown.length} tickets)</span>
                <OpenClosedCounts statuses={shown.map(r => r.status)} />
              </div>
              <TableClearButton onClick={() => { setSearch(''); chooseLimit('ALL'); }} />
            </div>
            <div className="overflow-auto max-h-[70vh]">
              <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
                <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                  <tr>
                    <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[50px]">Sl No</th>
                    <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[50px] z-30 bg-slate-900 min-w-[150px]">Ticket No</th>
                    {HEADERS.map(h => (
                      <th key={h} className="py-1.5 px-3 border-r border-slate-800 last:border-r-0 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {shown.map((r, i) => {
                    const ticket = ticketByNo.get(r.ticketNo.toLowerCase());
                    const cells = [r.client, r.module, showTime(r.minutes), r.liveStoppage, r.tempSolution, showTime(r.beforeDept), r.firstDept, showTime(r.deptToTempSol), showTime(r.raiseToDept), r.raised, r.department, r.ticketStatus, r.priority, r.path];
                    return (
                      <tr key={r.ticketNo} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                        <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">{i + 1}</td>
                        <td className="py-1 px-3 font-bold border-r border-slate-200 whitespace-nowrap sticky left-[50px] z-10 bg-white group-hover:bg-slate-50">
                          {ticket ? (
                            <button type="button" onClick={() => setSelectedTicket(ticket)} className="text-[#006B81] hover:underline font-bold cursor-pointer" title="Click to view ticket details">
                              {r.ticketNo}
                            </button>
                          ) : (
                            <span className="text-slate-700">{r.ticketNo}</span>
                          )}
                        </td>
                        {cells.map((v, c) => (
                          <td
                            key={HEADERS[c]}
                            className={`py-1 px-3 border-r border-slate-200 whitespace-nowrap tabular-nums ${
                              HEADERS[c] === 'Time Taken' ? `font-bold ${r.above6 ? 'text-rose-700' : 'text-emerald-700'}` : 'text-slate-700 font-medium'
                            }`}
                          >
                            {v || '—'}
                          </td>
                        ))}
                        <td className="py-1 px-3 text-slate-700 font-medium max-w-[360px] truncate" title={r.detail}>{r.detail || '—'}</td>
                      </tr>
                    );
                  })}
                  {shown.length === 0 && (
                    <tr>
                      <td colSpan={HEADERS.length + 2} className="py-10 text-center text-slate-400">No tickets match the current filter.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-600">
              Time from Live Stoppage to Temp Solution, in office hours: 9 AM to 6 PM without lunch (1 to 2 PM), Sundays and the 2nd Saturday. Tickets raised from 1 Dec 2026. Sheet: {data.fileName}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
