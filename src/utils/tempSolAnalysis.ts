import * as XLSX from 'xlsx';
import { uploadPortalJson } from './cloudSync';

/** One row = one Live Stoppage ticket with a temp solution. Times are office minutes (worked out by "download sheets"). */
export interface TempSolRow {
  ticketNo: string;
  client: string;
  module: string;
  iopCode: string;
  nature: string;
  priority: string;
  status: string; // Open / Closed
  department: string;
  departmentTime?: number | null; // time with the current department when the sheet was made; none for closed tickets and older sheets
  ticketStatus: string;
  raised: string; // dd/mm/yyyy hh:mm AM/PM
  liveStoppage: string;
  tempSolution: string;
  minutes: number; // Live Stoppage -> Temp Solution: the 6 hour rule and the averages use this
  total?: number; // Raised -> Temp Solution, set by withTotal
  above6: boolean;
  raiseToDept: number | null;
  firstDept: string;
  deptToTempSol: number | null;
  path: string;
  detail: string;
}

export interface TempSolData {
  rows: TempSolRow[];
  fileName: string;
  updatedAt: string;
}

const STORAGE_KEY = 'it_portal_temp_sol_analysis_v1';
const SHEET = 'tempsolanalysis';
export const TEMP_SOL_EVENT = 'temp-sol-analysis-updated';

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Excel serial number -> "23/12/2026 06:05 PM" */
const dateTime = (v: unknown): string => {
  if (typeof v !== 'number') return String(v ?? '').trim();
  const d = XLSX.SSF.parse_date_code(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.d)}/${p(d.m)}/${d.y} ${p(d.H % 12 || 12)}:${p(d.M)} ${d.H < 12 ? 'AM' : 'PM'}`;
};

/** Reads the "Temp Sol Analysis" tab. Null when the sheet was made before that tab existed. */
export async function parseTempSolFile(file: File): Promise<TempSolData | null> {
  const bytes = await file.arrayBuffer();
  const sheetName = XLSX.read(bytes, { type: 'array', bookSheets: true }).SheetNames.find(n => norm(n) === SHEET);
  if (!sheetName) return null;
  const workbook = XLSX.read(bytes, { type: 'array', sheets: sheetName }); // only this tab: the other tabs are large
  const raw = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, defval: '' });
  const headers = (raw[0] || []).map(norm);
  const missing = ['Ticket No', 'Client', 'Module', 'Time Taken', 'Above 6 Hrs'].filter(h => !headers.includes(norm(h)));
  if (missing.length > 0) throw new Error(`Temp Sol Analysis: missing column(s) ${missing.join(', ')}.`);

  const rows: TempSolRow[] = [];
  raw.slice(1).forEach(r => {
    const get = (h: string) => r[headers.indexOf(norm(h))] ?? '';
    const text = (h: string) => String(get(h)).trim();
    // durations are stored as days; whole minutes are shown, seconds are dropped
    const minutes = (h: string) => { const v = get(h); return typeof v === 'number' ? Math.floor(Math.round(v * 86400) / 60) : null; };
    if (!text('Ticket No')) return;
    rows.push({
      ticketNo: text('Ticket No'),
      client: text('Client'),
      module: text('Module') || 'No Module',
      iopCode: text('IOP Code'),
      nature: text('Nature'),
      priority: text('Priority'),
      status: text('Status'),
      department: text('Current Department'),
      departmentTime: minutes('Current Department Time'),
      ticketStatus: text('Ticket Status'),
      raised: dateTime(get('Raised Time')),
      liveStoppage: dateTime(get('Live Stoppage Time')),
      tempSolution: dateTime(get('Temp Solution Time')),
      minutes: minutes('Time Taken') ?? 0,
      above6: text('Above 6 Hrs').toLowerCase() === 'yes',
      raiseToDept: minutes('Raise to Department'),
      firstDept: text('First Department'),
      deptToTempSol: minutes('Department to Temp Solution'),
      path: text('Department Path'),
      detail: text('Detail'),
    });
  });
  return { rows, fileName: file.name, updatedAt: new Date().toISOString() };
}

/** share = also send to the cloud so other users see it (false when it came from the cloud). */
export function saveTempSolData(data: TempSolData, share: boolean): void {
  if (!data || !Array.isArray(data.rows)) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[TempSol] Could not cache data:', err);
  }
  window.dispatchEvent(new CustomEvent(TEMP_SOL_EVENT));
  if (share) void uploadPortalJson('portal/temp-sol-analysis.json', data);
}

/** "23/12/2026 06:05 PM" -> Date */
const toDate = (v: string): Date | null => {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}) (AM|PM)$/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1], (+m[4] % 12) + (m[6] === 'PM' ? 12 : 0), +m[5]) : null;
};

/** Office minutes between two moments: 9 AM - 1 PM and 2 PM - 6 PM, without Sundays and the 2nd Saturday (same rule as "download sheets"). */
export function officeMinutes(from: Date, to: Date): number {
  let total = 0;
  for (const d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d <= to; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0 || (d.getDay() === 6 && d.getDate() >= 8 && d.getDate() <= 14)) continue;
    for (const [start, end] of [[9, 13], [14, 18]]) {
      const a = Math.max(from.getTime(), new Date(d).setHours(start));
      const b = Math.min(to.getTime(), new Date(d).setHours(end));
      total += Math.max(0, b - a);
    }
  }
  return Math.floor(total / 60000);
}

/** Total Time on the page = Raise to Dept + Dept to Temp Sol, so the columns add up. Without a department step: Raised to Temp Solution. */
function withTotal(r: TempSolRow): TempSolRow {
  const [from, to] = [toDate(r.raised), toDate(r.tempSolution)];
  const total = r.raiseToDept !== null && r.deptToTempSol !== null
    ? r.raiseToDept + r.deptToTempSol
    : from && to ? officeMinutes(from, to) : r.minutes;
  return { ...r, total };
}

export function loadTempSolData(): TempSolData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? (JSON.parse(raw) as TempSolData) : null;
    return data && { ...data, rows: data.rows.map(withTotal) };
  } catch {
    return null;
  }
}

/** Raised-date filter of the page. period: ALL, THIS_MONTH, LAST_7, CUSTOM or one month ("2027-01"). from / to are used by CUSTOM only. */
export interface TempSolPeriod {
  period: string;
  from: string; // YYYY-MM-DD, '' = open
  to: string;
}

const PERIOD_KEY = 'it_portal_temp_sol_period_v1';
export const ALL_DATES: TempSolPeriod = { period: 'ALL', from: '', to: '' };

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** "23/12/2026 06:05 PM" -> "2026-12-23" */
export const raisedDay = (r: TempSolRow): string => {
  const m = r.raised.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
};

/** First and last day of the chosen period ('' = open). */
export function periodRange(p: TempSolPeriod, today = new Date()): { from: string; to: string } {
  const [y, m, d] = [today.getFullYear(), today.getMonth(), today.getDate()];
  if (p.period === 'CUSTOM') return { from: p.from, to: p.to };
  if (p.period === 'THIS_MONTH') return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)) };
  if (p.period === 'LAST_7') return { from: ymd(new Date(y, m, d - 6)), to: ymd(today) };
  if (/^\d{4}-\d{2}$/.test(p.period)) {
    const [py, pm] = p.period.split('-').map(Number);
    return { from: `${p.period}-01`, to: ymd(new Date(py, pm, 0)) };
  }
  return { from: '', to: '' };
}

/** The last choice is kept in this browser, so the page opens with it again. */
export function savePeriod(p: TempSolPeriod): void {
  try {
    localStorage.setItem(PERIOD_KEY, JSON.stringify(p));
  } catch { /* the filter still works for this visit */ }
}

export function loadPeriod(): TempSolPeriod {
  try {
    const p = JSON.parse(localStorage.getItem(PERIOD_KEY) || 'null');
    return p && typeof p.period === 'string' ? { period: p.period, from: String(p.from || ''), to: String(p.to || '') } : ALL_DATES;
  } catch {
    return ALL_DATES;
  }
}
