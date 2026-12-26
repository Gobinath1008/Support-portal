import * as XLSX from 'xlsx';
import { uploadPortalJson } from './cloudSync';
import { dateTime } from './tempSolAnalysis';

/** One row = one Live Stoppage ticket. TAT = raised until the Live Stoppage flag is first set (Support sets it while sending the ticket to a department), in office minutes (worked out by "download sheets"). */
export interface SupportTatRow {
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
  flagged: string; // Live Stoppage flag first set
  minutes: number; // Raised -> flag
  firstDept: string;
  above2: boolean;
  detail: string;
}

export interface SupportTatData {
  rows: SupportTatRow[];
  fileName: string;
  updatedAt: string;
}

const STORAGE_KEY = 'it_portal_support_tat_v1';
export const SUPPORT_TAT_EVENT = 'support-tat-updated';

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Reads the "Support Live Stoppage TAT" tab. Null when the sheet was made before that tab existed. */
export async function parseSupportTatFile(file: File): Promise<SupportTatData | null> {
  const bytes = await file.arrayBuffer();
  const sheetName = XLSX.read(bytes, { type: 'array', bookSheets: true }).SheetNames.find(n => norm(n) === 'supportlivestoppagetat');
  if (!sheetName) return null;
  const workbook = XLSX.read(bytes, { type: 'array', sheets: sheetName }); // only this tab: the other tabs are large
  const raw = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, defval: '' });
  const headers = (raw[0] || []).map(norm);
  const missing = ['Ticket No', 'Client', 'Raised Time', 'Live Stoppage Time', 'Raise to Live Stoppage', 'Above 2 Hrs'].filter(h => !headers.includes(norm(h)));
  if (missing.length > 0) throw new Error(`Support Live Stoppage TAT: missing column(s) ${missing.join(', ')}.`);

  const rows: SupportTatRow[] = [];
  raw.slice(1).forEach(r => {
    const get = (h: string) => r[headers.indexOf(norm(h))] ?? '';
    const text = (h: string) => String(get(h)).trim();
    // stored as days; whole minutes are shown, seconds are dropped
    const minutes = (h: string) => Math.floor(Math.round((Number(get(h)) || 0) * 86400) / 60);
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
      flagged: dateTime(get('Live Stoppage Time')),
      minutes: minutes('Raise to Live Stoppage'),
      firstDept: text('First Department'),
      above2: text('Above 2 Hrs').toLowerCase() === 'yes',
      detail: text('Detail'),
    });
  });
  return { rows, fileName: file.name, updatedAt: new Date().toISOString() };
}

/** share = also send to the cloud so other users see it (false when it came from the cloud). */
export function saveSupportTatData(data: SupportTatData, share: boolean): void {
  if (!data || !Array.isArray(data.rows)) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[SupportTat] Could not cache data:', err);
  }
  window.dispatchEvent(new CustomEvent(SUPPORT_TAT_EVENT));
  if (share) void uploadPortalJson('portal/support-tat.json', data);
}

export function loadSupportTatData(): SupportTatData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SupportTatData) : null;
  } catch {
    return null;
  }
}
