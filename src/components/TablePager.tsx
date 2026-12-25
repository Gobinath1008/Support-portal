import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Records on one page of a ticket table: 10 unless the person picks another; the choice is kept in that browser for every table. */
const PAGE_SIZES = [10, 25, 100];
const SIZE_KEY = 'it_portal_table_page_size';

const loadSize = (): number => {
  try {
    const saved = Number(localStorage.getItem(SIZE_KEY));
    return PAGE_SIZES.includes(saved) ? saved : PAGE_SIZES[0];
  } catch {
    return PAGE_SIZES[0];
  }
};

export interface TablePage<T> {
  rows: T[];
  start: number; // records before this page: Sl No = start + index + 1
  total: number;
  page: number;
  pages: number;
  size: number;
  setPage: (page: number) => void;
  setSize: (size: number) => void;
}

/**
 * Paging for a ticket table: `const paged = usePaging()` once, then `paged(list, r => r.ticketNo)` where the table is drawn.
 * Goes back to page 1 when the list has other tickets or another order (filter, search, card, client),
 * and stays on the page when only the details of the same tickets change.
 */
export const usePaging = () => {
  const [at, setAt] = useState({ list: '', page: 1 });
  const [size, setSizeState] = useState(loadSize);
  return <T,>(all: T[], keyOf: (row: T) => string): TablePage<T> => {
    const list = all.map(keyOf).join('|');
    const pages = Math.max(1, Math.ceil(all.length / size));
    const page = at.list === list ? Math.min(at.page, pages) : 1;
    const start = (page - 1) * size;
    const setPage = (p: number) => setAt({ list, page: p });
    const setSize = (n: number) => {
      setSizeState(n);
      setPage(Math.floor(start / n) + 1); // the first record on screen stays on screen
      try {
        localStorage.setItem(SIZE_KEY, String(n));
      } catch {
        // storage blocked: the choice lasts until the page is left
      }
    };
    return { rows: all.slice(start, start + size), start, total: all.length, page, pages, size, setPage, setSize };
  };
};

/** First, last and the pages around the current one; 0 = a gap. */
const pageNumbers = (page: number, pages: number): number[] => {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const from = Math.max(2, Math.min(page - 1, pages - 4));
  const to = Math.min(pages - 1, Math.max(page + 1, 5));
  const middle = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return [1, ...(from > 2 ? [0] : []), ...middle, ...(to < pages - 1 ? [0] : []), pages];
};

const BUTTON = 'inline-flex items-center justify-center gap-1 h-7 min-w-7 px-2 rounded-lg border text-xs font-semibold tabular-nums transition-colors';
const NORMAL = 'border-slate-200 bg-white text-slate-600 hover:bg-[#E6F3F6] hover:text-[#006B81] cursor-pointer disabled:opacity-40 disabled:pointer-events-none';

/** Bar below a ticket table: which records are shown, and the page buttons. */
export const TablePager = <T,>({ paged }: { paged: TablePage<T> }) => {
  const { rows, start, total, page, pages, size, setPage, setSize } = paged;
  if (total === 0) return null;
  return (
    <div className="px-4 py-2 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3 flex-wrap text-xs text-slate-600">
      <div className="flex items-center gap-4 flex-wrap">
        <span className="tabular-nums">
          Showing <span className="font-semibold text-slate-800">{start + 1}–{start + rows.length}</span> of{' '}
          <span className="font-semibold text-slate-800">{total}</span>
        </span>
        {total > PAGE_SIZES[0] && (
          <label className="flex items-center gap-1.5">
            Rows per page
            <select
              value={size}
              onChange={e => setSize(Number(e.target.value))}
              className="h-7 px-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-800 outline-none focus:border-[#006B81] cursor-pointer"
            >
              {PAGE_SIZES.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      {pages > 1 && (
        <nav aria-label="Table pages" className="flex items-center gap-1">
          <button type="button" className={`${BUTTON} ${NORMAL}`} disabled={page === 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </button>
          {pageNumbers(page, pages).map((n, i) =>
            n === 0 ? (
              <span key={`gap-${i}`} className="px-1 text-slate-400">…</span>
            ) : (
              <button
                key={n}
                type="button"
                aria-current={n === page ? 'page' : undefined}
                className={`${BUTTON} ${n === page ? 'border-[#006B81] bg-[#006B81] text-white' : NORMAL}`}
                onClick={() => setPage(n)}
              >
                {n}
              </button>
            )
          )}
          <button type="button" className={`${BUTTON} ${NORMAL}`} disabled={page === pages} onClick={() => setPage(page + 1)}>
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </nav>
      )}
    </div>
  );
};
