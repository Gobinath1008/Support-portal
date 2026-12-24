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
  ticketStatus: string;
  raised: string; // dd/mm/yyyy hh:mm AM/PM
  liveStoppage: string;
  tempSolution: string;
  minutes: number; // Live Stoppage -> Temp Solution
  above6: boolean;
  raiseToDept: number | null;
  beforeDept: number | null;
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
      ticketStatus: text('Ticket Status'),
      raised: dateTime(get('Raised Time')),
      liveStoppage: dateTime(get('Live Stoppage Time')),
      tempSolution: dateTime(get('Temp Solution Time')),
      minutes: minutes('Time Taken') ?? 0,
      above6: text('Above 6 Hrs').toLowerCase() === 'yes',
      raiseToDept: minutes('Raise to Department'),
      beforeDept: minutes('Before Department'),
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

export function loadTempSolData(): TempSolData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TempSolData) : null;
  } catch {
    return null;
  }
}
