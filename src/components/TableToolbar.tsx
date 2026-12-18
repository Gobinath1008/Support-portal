import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Ticket } from '../types/ticket';

/**
 * Search icon for the top-left of a table toolbar.
 * Click the icon to open a small search box; it stays open while it has text.
 */
export const TableSearch: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder = 'Search ticket, client, dept, status...' }) => {
  const [open, setOpen] = useState(value !== '');
  const inputRef = useRef<HTMLInputElement>(null);
  const show = open || value !== '';

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!show) {
    return (
      <button
        type="button"
        title="Search in this table"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#006B81] hover:border-[#006B81]/40 transition-colors cursor-pointer shrink-0"
      >
        <Search className="w-3.5 h-3.5" />
      </button>
    );
  }

  return (
    <div className="relative w-56 max-w-full shrink-0">
      <Search className="w-3.5 h-3.5 text-[#006B81] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        onBlur={() => { if (!value) setOpen(false); }}
        onKeyDown={e => { if (e.key === 'Escape') { onChange(''); setOpen(false); } }}
        className="w-full h-7 pl-8 pr-7 text-xs bg-white border border-[#006B81]/40 rounded-lg outline-none focus:border-[#006B81]"
      />
      <button
        type="button"
        title="Close search"
        onMouseDown={e => e.preventDefault()}
        onClick={() => { onChange(''); setOpen(false); }}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
};

/** Clear button for the top-right of a table toolbar. */
export const TableClearButton: React.FC<{ onClick: () => void; title?: string }> = ({
  onClick,
  title = 'Clear search and selections',
}) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
  >
    <X className="w-3 h-3" /> Clear
  </button>
);

/** Text match used by the table search boxes. */
export const ticketMatches = (t: Partial<Ticket> | undefined, q: string): boolean => {
  if (!q) return true;
  if (!t) return false;
  return [t.ticketNo, t.client, t.department, t.assignedDepartment, t.module, t.status, t.ticketStatus, t.priority, t.supportResource, t.details]
    .some(v => String(v ?? '').toLowerCase().includes(q));
};
