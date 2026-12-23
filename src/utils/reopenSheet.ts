import * as XLSX from 'xlsx';
import { uploadPortalJson } from './cloudSync';
import { formatDateToYMD, parseDateToMidnight } from './excelParser';

/** One row = one reopen (a ticket reopened twice has two rows). */
export interface ReopenRow {
  ticketNo: string;
  type: 'Live' | 'UTA';
  client: string;
  project: string;
  module: string;
  iopCode: string;
  nature: string;
  priority: string;
  raisedDate: string; // YYYY-MM-DD
  reopenNo: number;
  reopenedBy: string; // Client / Support
  reopenedDate: string; // YYYY-MM-DD
  sentToQaDate: string; // YYYY-MM-DD
  statusBefore: string;
  status: string; // Open / Closed
  department: string;
  ticketStatus: string;
  detail: string;
}

export interface ReopenData {
  rows: ReopenRow[];
  fileName: string;
  updatedAt: string;
}

const STORAGE_KEY = 'it_portal_reopen_sheet_v1';
export const REOPEN_EVENT = 'reopen-sheet-updated';

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Checks the tabs of an upload: the full Dashboard Sheet, or an Audit Log export. Throws when a needed tab is missing. */
export async function detectSheetKind(file: File): Promise<'dashboard' | 'audit'> {
  const names = XLSX.read(await file.arrayBuffer(), { type: 'array', bookSheets: true }).SheetNames.map(norm);
  if (names.length === 1 && names[0] === 'auditlog') return 'audit';
  const missing = ['Support Analysis', 'Reopen Sheet'].filter(tab => !names.includes(norm(tab)));
  if (missing.length > 0) {
    throw new Error(`"${file.name}" has no ${missing.join(' and no ')} tab. Upload the Dashboard Sheet from "download sheets".`);
  }
  return 'dashboard';
}

export async function parseReopenFile(file: File): Promise<ReopenData> {
  const bytes = await file.arrayBuffer();
  const sheetName = XLSX.read(bytes, { type: 'array', bookSheets: true }).SheetNames.find(n => norm(n) === 'reopensheet');
  if (!sheetName) throw new Error(`"${file.name}" has no "Reopen Sheet" tab.`);
  const workbook = XLSX.read(bytes, { type: 'array', sheets: sheetName }); // only this tab: the other tabs are large
  const raw = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, defval: '' });
  const headers = (raw[0] || []).map(norm);
  const missing = ['Ticket No', 'Type', 'Client', 'Sent to QA Date'].filter(h => !headers.includes(norm(h)));
  if (missing.length > 0) throw new Error(`Reopen Sheet: missing column(s) ${missing.join(', ')}.`);

  const rows: ReopenRow[] = [];
  raw.slice(1).forEach(r => {
    const get = (h: string) => r[headers.indexOf(norm(h))] ?? '';
    const text = (h: string) => String(get(h)).trim();
    const date = (h: string) => formatDateToYMD(parseDateToMidnight(get(h)));
    if (!text('Ticket No')) return;
    rows.push({
      ticketNo: text('Ticket No'),
      type: text('Type').toUpperCase() === 'UTA' ? 'UTA' : 'Live',
      client: text('Client'),
      project: text('Project'),
      module: text('Module'),
      iopCode: text('IOP Code'),
      nature: text('Nature'),
      priority: text('Priority'),
      raisedDate: date('Raised Date'),
      reopenNo: Number(get('Reopen No')) || 1,
      reopenedBy: text('Reopened By'),
      reopenedDate: date('Reopened Date'),
      sentToQaDate: date('Sent to QA Date'),
      statusBefore: text('Status Before Reopen'),
      status: text('Status'),
      department: text('Current Department'),
      ticketStatus: text('Ticket Status'),
      detail: text('Detail'),
    });
  });
  return { rows, fileName: file.name, updatedAt: new Date().toISOString() };
}

/** share = also send to the cloud so other users see it (false when it came from the cloud). */
export function saveReopenData(data: ReopenData, share: boolean): void {
  if (!data || !Array.isArray(data.rows)) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.warn('[Reopen] Could not cache data:', err);
  }
  window.dispatchEvent(new CustomEvent(REOPEN_EVENT));
  if (share) void uploadPortalJson('portal/reopen-status.json', data);
}

export function loadReopenData(): ReopenData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ReopenData) : null;
  } catch {
    return null;
  }
}
