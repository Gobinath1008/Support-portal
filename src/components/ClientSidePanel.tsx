import React, { useMemo, useState } from 'react';
import { Search, Users, X } from 'lucide-react';

/** Normalised client name used for counting and filtering ('' → 'Internal'). */
export const clientKey = (client: string | undefined | null): string => (client || '').trim() || 'Internal';

interface ClientSidePanelProps {
  /** Client name of every row currently in scope (before the client filter). */
  clients: Array<string | undefined | null>;
  selected: string; // 'ALL' or a client name
  onSelect: (client: string) => void;
}

/** Left-side client-wise count panel (same look as All Tickets / Escalation). */
export const ClientSidePanel: React.FC<ClientSidePanelProps> = ({ clients, selected, onSelect }) => {
  const [query, setQuery] = useState('');

  const metrics = useMemo(() => {
    const map = new Map<string, number>();
    clients.forEach(c => {
      const k = clientKey(c);
      map.set(k, (map.get(k) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([client, count]) => ({ client, count }))
      .sort((a, b) => b.count - a.count);
  }, [clients]);

  if (metrics.length === 0) return null;

  const q = query.toLowerCase().trim();

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden lg:sticky lg:top-4">
      <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-[#006B81] shrink-0" />
          <span className="text-xs font-bold text-slate-900 uppercase tracking-wide truncate">
            Clients ({metrics.length})
          </span>
        </div>
        {selected !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelect('ALL')}
            className="text-[11px] font-semibold text-[#006B81] hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
          >
            <span>Clear</span>
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {metrics.length > 5 && (
        <div className="p-2.5 border-b border-slate-100">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search client..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#006B81]"
            />
          </div>
        </div>
      )}

      <div className="p-2 space-y-1 max-h-[65vh] overflow-y-auto">
        <button
          type="button"
          onClick={() => onSelect('ALL')}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
            selected === 'ALL' ? 'bg-[#006B81] text-white font-semibold' : 'text-slate-700 hover:bg-slate-100 font-medium'
          }`}
        >
          <span>All Clients</span>
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
              selected === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {clients.length}
          </span>
        </button>

        {metrics
          .filter(m => !q || m.client.toLowerCase().includes(q))
          .map(m => {
            const isSelected = selected === m.client;
            return (
              <button
                type="button"
                key={m.client}
                onClick={() => onSelect(isSelected ? 'ALL' : m.client)}
                title={`${m.client} (${m.count} tickets)`}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                  isSelected ? 'bg-[#006B81] text-white font-semibold' : 'text-slate-700 hover:bg-[#E6F3F6]/60 font-medium'
                }`}
              >
                <span className="truncate flex-1">{m.client}</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  {m.count}
                </span>
              </button>
            );
          })}
      </div>
    </aside>
  );
};
