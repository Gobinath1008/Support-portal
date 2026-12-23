import React, { useEffect, useMemo, useState } from 'react';
import { FlaskConical, Radio, RotateCcw, Upload } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { ClientSidePanel, clientKey } from '../components/ClientSidePanel';
import { KpiCard } from '../components/KpiCard';
import { OpenClosedCounts } from '../components/OpenClosedCounts';
import { TableClearButton, TableSearch } from '../components/TableToolbar';
import { formatDateToDisplay, parseDateToMidnight } from '../utils/excelParser';
import { loadReopenData, REOPEN_EVENT, ReopenData, ReopenRow } from '../utils/reopenSheet';

type TypeFilter = 'ALL' | ReopenRow['type'];
type ByFilter = 'ALL' | 'Client' | 'Support';

// Same chips as the Dashboard "Tickets In (Raised)" card
const BY_CHIPS = [
  { by: 'Client' as const, base: 'bg-rose-50 text-rose-700 hover:ring-1 hover:ring-rose-300', active: 'ring-1 ring-rose-400' },
  { by: 'Support' as const, base: 'bg-[#E6F3F6] text-[#006B81] hover:ring-1 hover:ring-[#006B81]/40', active: 'ring-1 ring-[#006B81]' },
];

const showDate = (ymd: string) => formatDateToDisplay(parseDateToMidnight(ymd));
const ticketCount = (rows: ReopenRow[]) => new Set(rows.map(r => r.ticketNo)).size;

const HEADERS = ['Type', 'Client', 'Module', 'Reopen No', 'Reopened By', 'Reopened Date', 'Sent to QA', 'Status Before Reopen', 'Current Dept', 'Ticket Status', 'Priority', 'Raised Date', 'Detail'];

export const ReopenStatusPage: React.FC = () => {
  const { setIsUploadModalOpen, allSupportTickets, tickets, setSelectedTicket } = useTickets();
  const [data, setData] = useState<ReopenData | null>(() => loadReopenData());
  const [type, setType] = useState<TypeFilter>('ALL');
  const [by, setBy] = useState<ByFilter>('ALL');
  const [client, setClient] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    const refresh = () => setData(loadReopenData());
    window.addEventListener(REOPEN_EVENT, refresh);
    return () => window.removeEventListener(REOPEN_EVENT, refresh);
  }, []);

  const rows = data?.rows ?? [];
  const live = useMemo(() => rows.filter(r => r.type === 'Live'), [rows]);
  const uta = useMemo(() => rows.filter(r => r.type === 'UTA'), [rows]);
  const inType = useMemo(
    () => (type === 'ALL' ? rows : type === 'Live' ? live : uta).filter(r => by === 'ALL' || r.reopenedBy === by),
    [type, by, rows, live, uta]
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return inType.filter(r => {
      if (client !== 'ALL' && clientKey(r.client) !== client) return false;
      return !q || [r.ticketNo, r.client, r.module, r.iopCode, r.reopenedBy, r.department, r.ticketStatus, r.detail].some(v => v.toLowerCase().includes(q));
    });
  }, [inType, client, search]);

  // Full ticket (for the detail drawer). The As on Date sheet has Live tickets only, so UTA numbers are plain text.
  const ticketByNo = useMemo(() => new Map([...allSupportTickets, ...tickets].map(t => [t.ticketNo.toLowerCase().trim(), t])), [allSupportTickets, tickets]);

  const chooseType = (t: TypeFilter, b: ByFilter = 'ALL') => {
    setType(t);
    setBy(b);
    setClient('ALL');
  };

  if (!data) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto mb-4 border border-[#006B81]/20">
          <RotateCcw className="w-8 h-8" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Reopen Sheet Found</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
          Upload the Dashboard As on Sheet and the Reopen Sheet together to see the reopen counts.
        </p>
        <button
          onClick={() => setIsUploadModalOpen(true)}
          className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#006B81] hover:bg-[#005567] cursor-pointer inline-flex items-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" /> Upload Sheets
        </button>
      </div>
    );
  }

  const cards = [
    { key: 'ALL' as const, title: 'Total Reopens (Live + UTA)', rows, icon: RotateCcw },
    { key: 'Live' as const, title: 'Live Reopens', rows: live, icon: Radio },
    { key: 'UTA' as const, title: 'UTA Reopens', rows: uta, icon: FlaskConical },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {cards.map(c => (
          <KpiCard
            key={c.key}
            title={c.title}
            value={c.rows.length}
            icon={c.icon}
            onClick={() => chooseType(c.key)}
            className={type === c.key ? '!border-[#006B81]' : ''}
            rightContent={
              <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums whitespace-nowrap">
                {BY_CHIPS.map(chip => (
                  <span
                    key={chip.by}
                    role="button"
                    title={`View reopens by ${chip.by}`}
                    onClick={e => { e.stopPropagation(); chooseType(c.key, chip.by); }}
                    className={`px-1.5 py-0.5 rounded cursor-pointer ${chip.base} ${type === c.key && by === chip.by ? chip.active : ''}`}
                  >
                    {chip.by}: {c.rows.filter(r => r.reopenedBy === chip.by).length}
                  </span>
                ))}
                <span title="Number of different tickets" className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                  Tickets: {ticketCount(c.rows)}
                </span>
              </div>
            }
          />
        ))}
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <ClientSidePanel clients={inType.map(r => r.client)} selected={client} onSelect={setClient} />

        <div className="flex-1 min-w-0 w-full bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <TableSearch value={search} onChange={setSearch} placeholder="Search ticket, client, module, status..." />
              <span className="text-xs font-bold text-slate-800">
                {type === 'ALL' ? 'Live + UTA' : type} Reopens{by !== 'ALL' ? ` by ${by}` : ''}{client !== 'ALL' ? ` – ${client}` : ''}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                ({filtered.length} reopens · {ticketCount(filtered)} tickets)
              </span>
              <OpenClosedCounts statuses={[...new Map(filtered.map(r => [r.ticketNo, r.status])).values()]} />
            </div>
            <TableClearButton onClick={() => { setSearch(''); chooseType('ALL'); }} />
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
                {filtered.map((r, i) => {
                  const ticket = ticketByNo.get(r.ticketNo.toLowerCase());
                  const cells = [r.type, r.client, r.module, r.reopenNo, r.reopenedBy, showDate(r.reopenedDate), showDate(r.sentToQaDate), r.statusBefore, r.department, r.ticketStatus, r.priority, showDate(r.raisedDate)];
                  return (
                    <tr key={`${r.ticketNo}-${r.reopenNo}`} className="hover:bg-[#E6F3F6]/40 transition-colors group">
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
                        <td key={HEADERS[c]} className="py-1 px-3 border-r border-slate-200 whitespace-nowrap text-slate-700 font-medium">{v || '—'}</td>
                      ))}
                      <td className="py-1 px-3 text-slate-700 font-medium max-w-[360px] truncate" title={r.detail}>{r.detail || '—'}</td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={HEADERS.length + 2} className="py-10 text-center text-slate-400">No reopens match the current filter.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-600">
            One reopen = the ticket goes to QA as Reopened from the client or Support. Cims Web only. Sheet: {data.fileName}
          </div>
        </div>
      </div>
    </div>
  );
};
