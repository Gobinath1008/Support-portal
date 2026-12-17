import React, { useState, useMemo } from 'react';
import { X, Search, Eye, Clock } from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from './StatusBadge';

export const AgingDrillDownModal: React.FC = () => {
  const { selectedAgingBucket, setSelectedAgingBucket, setSelectedTicket } = useTickets();
  const [searchTerm, setSearchTerm] = useState('');

  const filteredTickets = useMemo(() => {
    if (!selectedAgingBucket) return [];
    if (!searchTerm.trim()) return selectedAgingBucket.tickets;
    const q = searchTerm.toLowerCase().trim();
    return selectedAgingBucket.tickets.filter(t => {
      return (
        t.ticketNo.toLowerCase().includes(q) ||
        t.client.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q)
      );
    });
  }, [selectedAgingBucket, searchTerm]);

  if (!selectedAgingBucket) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-md"
              style={{ backgroundColor: selectedAgingBucket.color }}
            >
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {selectedAgingBucket.titleOverride ||
                  `Action Pending (${selectedAgingBucket.scopeLabel || 'Support Team'}) – ${selectedAgingBucket.label}`}
              </h2>
              <p className="text-xs text-slate-500">
                {selectedAgingBucket.count} tickets{selectedAgingBucket.titleOverride ? '' : ' pending action'} • Primary Dept:{' '}
                <span className="font-semibold text-slate-700">
                  {selectedAgingBucket.primaryDepartment}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedAgingBucket(null)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search in this bucket..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#006B81]"
            />
          </div>
          <span className="text-xs text-slate-500">
            Showing {filteredTickets.length} of {selectedAgingBucket.count} tickets
          </span>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-x-auto overflow-y-auto max-h-[60vh] scroll-smooth">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
              <tr>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[45px]">
                  Sl No
                </th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[45px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[140px]">
                  Ticket No
                </th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Pending</th>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                <th className="py-1.5 px-3 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredTickets.map((t, idx) => (
                <tr key={t.ticketNo} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                  <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                    {t.slNo || idx + 1}
                  </td>
                  <td className="py-1 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-[45px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                    <button
                      onClick={() => { setSelectedAgingBucket(null); setSelectedTicket(t); }}
                      className="text-[#006B81] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                    >
                      {t.ticketNo}
                    </button>
                  </td>
                  <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{t.client}</td>
                  <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">{t.department}</td>
                  <td className="py-1 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap">{t.raisedDateFormatted}</td>
                  <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                    <span
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold text-white shadow-xs"
                      style={{ backgroundColor: selectedAgingBucket.color }}
                    >
                      {t.daysPending} Days
                    </span>
                  </td>
                  <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                    <StatusBadge status={t.status} />
                  </td>
                  <td className="py-1 px-3 text-right whitespace-nowrap">
                    <button
                      onClick={() => { setSelectedAgingBucket(null); setSelectedTicket(t); }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#006B81] bg-[#E6F3F6] hover:bg-[#d6ebf0] transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
              {filteredTickets.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No tickets found matching your search term.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            onClick={() => setSelectedAgingBucket(null)}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
