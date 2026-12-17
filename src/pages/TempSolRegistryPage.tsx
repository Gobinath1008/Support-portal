import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Search, Users, X, Upload } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { Ticket } from '../types/ticket';
import { StatusBadge } from '../components/StatusBadge';
import {
  loadTempSolRegistry,
  TempSolRegistryData,
  TEMP_SOL_REGISTRY_EVENT,
} from '../utils/tempSolRegistry';

// Group by client code (e.g. B1158) so name variants of the same client merge
const clientKey = (name: string) => {
  const m = (name || '').trim().match(/^B\d{4}/i);
  return m ? m[0].toUpperCase() : (name || '').trim() || 'Unspecified';
};

export const TempSolRegistryPage: React.FC = () => {
  const { setIsUploadModalOpen, allSupportTickets, ticketsDetailsAll, setSelectedTicket } = useTickets();
  const [data, setData] = useState<TempSolRegistryData | null>(() => loadTempSolRegistry());
  const [selectedClient, setSelectedClient] = useState('ALL');
  const [search, setSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');

  useEffect(() => {
    const refresh = () => setData(loadTempSolRegistry());
    window.addEventListener(TEMP_SOL_REGISTRY_EVENT, refresh);
    return () => window.removeEventListener(TEMP_SOL_REGISTRY_EVENT, refresh);
  }, []);

  const rows = data?.rows ?? [];

  // Live status lookup: Support Analysis first, then Tickets Details
  const liveStatusMap = useMemo(() => {
    const map = new Map<string, { status: string; openClosed: string; department: string; source: string; ticket: Ticket }>();
    (ticketsDetailsAll || []).forEach(t => {
      const k = (t.ticketNo || '').toLowerCase().trim();
      if (k) map.set(k, { status: t.ticketStatus || t.status || '', openClosed: '', department: t.assignedDepartment || t.department || '', source: 'Tickets Details', ticket: t });
    });
    (allSupportTickets || []).forEach(t => {
      const k = (t.ticketNo || '').toLowerCase().trim();
      if (k) map.set(k, { status: t.ticketStatus || t.status || '', openClosed: t.status || '', department: t.assignedDepartment || t.department || '', source: 'Support Analysis', ticket: Object.keys(t.rawRow || {}).length === 0 && map.get(k)?.ticket ? map.get(k)!.ticket : t });
    });
    return map;
  }, [allSupportTickets, ticketsDetailsAll]);

  const getLive = (ticketNo: string) => liveStatusMap.get((ticketNo || '').toLowerCase().trim());

  const clients = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    rows.forEach(r => {
      const key = clientKey(r.clientName);
      const e = map.get(key) || { name: r.clientName || 'Unspecified', count: 0 };
      e.count++;
      if ((r.clientName || '').length > e.name.length) e.name = r.clientName;
      map.set(key, e);
    });
    return Array.from(map.entries())
      .map(([key, v]) => ({ key, client: v.name, count: v.count }))
      .sort((a, b) => b.count - a.count || a.client.localeCompare(b.client));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return rows.filter(r => {
      if (selectedClient !== 'ALL' && clientKey(r.clientName) !== selectedClient) return false;
      if (!q) return true;
      return [r.ticketNo, getLive(r.ticketNo)?.status || '', r.description, r.availableHotfix, r.fileType, r.receivedTeam, r.receivedResource, r.clientName, r.spName, r.remark]
        .some(v => v.toLowerCase().includes(q));
    });
  }, [rows, selectedClient, search, liveStatusMap]);

  if (rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto mb-4 border border-[#006B81]/20">
          <ClipboardList className="w-8 h-8" />
        </div>
        <h3 className="text-base font-bold text-slate-900">No Client-wise Temp Sol Registry Found</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
          Upload the As on Date Sheet ("As on Date Support Status" Excel). The "Clientwise Temp Sol Registry" sheet will be read automatically.
        </p>
        <button
          onClick={() => setIsUploadModalOpen(true)}
          className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#006B81] hover:bg-[#005567] cursor-pointer inline-flex items-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5" /> Upload Excel
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-[#006B81]" />
          <div>
            <h2 className="text-base font-bold text-slate-900">Client-wise Temp Sol Registry</h2>
            <p className="text-[11px] text-slate-500">
              {rows.length} entries · {clients.length} clients · Sheet: {data?.sheetName}
            </p>
          </div>
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search ticket, status, hotfix, SP name..."
            className="h-10 w-72 pl-8 pr-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#006B81]"
          />
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* Client list (same style as All Tickets) */}
        <aside className="w-full lg:w-72 shrink-0 bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden lg:sticky lg:top-4">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-[#006B81] shrink-0" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wide truncate">Clients ({clients.length})</span>
            </div>
            {selectedClient !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedClient('ALL')}
                className="text-[11px] font-semibold text-[#006B81] hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
              >
                <span>Clear</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {clients.length > 5 && (
            <div className="p-2.5 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search client..."
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#006B81]"
                />
              </div>
            </div>
          )}

          <div className="p-2 space-y-1 max-h-[65vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedClient('ALL')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                selectedClient === 'ALL' ? 'bg-[#006B81] text-white font-semibold' : 'text-slate-700 hover:bg-slate-100 font-medium'
              }`}
            >
              <span>All Clients</span>
              <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${selectedClient === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {rows.length}
              </span>
            </button>
            {clients
              .filter(c => !clientSearch.trim() || c.client.toLowerCase().includes(clientSearch.toLowerCase().trim()))
              .map(c => {
                const isSelected = selectedClient === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setSelectedClient(isSelected ? 'ALL' : c.key)}
                    title={`${c.client} (${c.count})`}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#006B81] text-white font-semibold' : 'text-slate-700 hover:bg-[#E6F3F6]/60 font-medium'
                    }`}
                  >
                    <span className="truncate flex-1">{c.client}</span>
                    <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'}`}>
                      {c.count}
                    </span>
                  </button>
                );
              })}
          </div>
        </aside>

        {/* Table card (same style as All Tickets Register) */}
        <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-[#E5ECF6] flex items-center gap-2">
            <span className="text-xs font-bold text-slate-800">Temp Sol Registry</span>
            <span className="text-[11px] text-slate-500 font-medium">({filtered.length} records)</span>
          </div>
          <div className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20 text-left">
                <tr>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap text-center w-14">Sl No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Ticket No</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Current Status (Live)</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Current Dept (Live)</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap text-center">Available Hotfix</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">File Type</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">File Version</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Received Team</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Received Resource</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap w-[200px] min-w-[200px]">Mail Subject</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap w-[200px] min-w-[200px]">SP Name</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap w-[200px] min-w-[200px]">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r, idx) => (
                  <tr key={`${r.ticketNo}-${idx}`} className="hover:bg-[#E6F3F6]/40 align-middle">
                    <td className="py-1 px-3 border-r border-slate-200 text-slate-500 text-center tabular-nums whitespace-nowrap">{r.slNo || idx + 1}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                      {(() => {
                        const live = getLive(r.ticketNo);
                        return live ? (
                          <button
                            type="button"
                            onClick={() => setSelectedTicket(live.ticket)}
                            className="font-bold text-[#006B81] hover:underline cursor-pointer"
                            title="Click to view ticket details"
                          >
                            {r.ticketNo}
                          </button>
                        ) : (
                          <span className="font-bold text-slate-500" title="Ticket not found in uploaded data">
                            {r.ticketNo || '—'}
                          </span>
                        );
                      })()}
                    </td>
                    {(() => {
                      const live = getLive(r.ticketNo);
                      return (
                        <>
                          <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap" title={live ? `From ${live.source}` : 'Ticket not found in Support Analysis / Tickets Details'}>
                            {live?.status ? (
                              <div className="flex items-center gap-1.5">
                                <StatusBadge status={live.status} />
                                {live.openClosed && live.openClosed.toLowerCase() !== live.status.toLowerCase() && (
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${live.openClosed.toLowerCase().startsWith('close') ? 'bg-slate-900 text-white' : 'bg-[#E6F3F6] text-[#006B81]'}`}>
                                    {live.openClosed}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">Not Found</span>
                            )}
                          </td>
                          <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap font-semibold text-slate-800">{live?.department || '—'}</td>
                        </>
                      );
                    })()}
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap font-semibold text-slate-800">{r.clientName || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap text-center">
                      {r.availableHotfix ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#E6F3F6] text-[#006B81] font-bold text-[11px]">{r.availableHotfix}</span>
                      ) : '—'}
                    </td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap text-slate-700">{r.fileType || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap text-slate-700 tabular-nums">{r.fileVersion || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap text-slate-700">{r.receivedTeam || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap text-slate-700">{r.receivedResource || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 text-slate-600 w-[200px] max-w-[200px] truncate whitespace-nowrap" title={r.mailSubject}>{r.mailSubject || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 text-slate-600 w-[200px] max-w-[200px] truncate whitespace-nowrap" title={r.spName}>{r.spName || '—'}</td>
                    <td className="py-1 px-3 border-r border-slate-200 text-slate-600 w-[200px] max-w-[200px] truncate whitespace-nowrap" title={r.remark}>{r.remark || '—'}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={13} className="py-10 text-center text-slate-400">No entries match the current filter.</td>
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
