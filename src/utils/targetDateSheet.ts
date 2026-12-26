import * as XLSX from 'xlsx';
import type { FileMeta, Ticket } from '../types/ticket';
import { uploadPortalJson } from './cloudSync';
import { formatDateToYMD, parseDateToMidnight, parseExcelFile } from './excelParser';

/** As on Date Sheet of the Target Date Management page. Separate from the Dashboard Sheet: neither replaces the other. */
export interface TargetDateData {
  tickets: Ticket[];
  meta: FileMeta;
}

const DATE_KEYS = [
  'raisedDate', 'priorityDate', 'publishDate', 'devTargetDate', 'devRevisedDate', 'qaTargetDate', 'qaRevisedDate',
  'dev1TargetDate', 'dev1RevisedDate', 'dev2TargetDate', 'dev2RevisedDate',
  'qa1TargetDate', 'qa1RevisedDate', 'qa2TargetDate', 'qa2RevisedDate',
] as const;

/** Dates as YYYY-MM-DD, so they do not move by a day in another time zone */
type StoredTicket = Omit<Ticket, (typeof DATE_KEYS)[number]> & Record<(typeof DATE_KEYS)[number], string | null>;
export interface StoredTargetDates {
  tickets: StoredTicket[];
  meta: Omit<FileMeta, 'uploadedAt'> & { uploadedAt: string };
}

const STORAGE_KEY = 'it_portal_target_date_sheet_v1';
export const TARGET_DATE_EVENT = 'target-date-sheet-updated';

const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

const store = (d: TargetDateData): StoredTargetDates => ({
  tickets: d.tickets.map(t => ({
    ...t,
    ...(Object.fromEntries(DATE_KEYS.map(k => [k, formatDateToYMD(t[k]) || null])) as Record<(typeof DATE_KEYS)[number], string | null>),
  })),
  meta: { ...d.meta, uploadedAt: d.meta.uploadedAt.toISOString() },
});

const revive = (d: StoredTargetDates): TargetDateData => ({
  tickets: d.tickets.map(t => ({
    ...t,
    ...(Object.fromEntries(DATE_KEYS.map(k => [k, parseDateToMidnight(t[k])])) as Record<(typeof DATE_KEYS)[number], Date | null>),
  })),
  meta: { ...d.meta, uploadedAt: new Date(d.meta.uploadedAt) },
});

/** Reads the As on Date Sheet. Throws when a tab is missing or it is the Dashboard Sheet. */
export async function parseTargetDateFile(file: File): Promise<TargetDateData> {
  const names = XLSX.read(await file.arrayBuffer(), { type: 'array', bookSheets: true }).SheetNames.map(norm);
  if (names.includes('reopensheet')) {
    throw new Error(`"${file.name}" is the Dashboard Sheet. Upload the As on Date Sheet here.`);
  }
  const missing = ['Support Analysis', 'Tickets Details'].filter(tab => !names.includes(norm(tab)));
  if (missing.length > 0) throw new Error(`"${file.name}" has no ${missing.join(' and no ')} tab. Upload the As on Date Sheet.`);
  const result = await parseExcelFile(file, { targetDatesOnly: true });
  if (!result.isValid || !result.fileMeta) throw new Error(result.error || `Could not read "${file.name}".`);
  if (result.tickets.length === 0) throw new Error(`"${file.name}" has no open tickets.`);
  // Only the columns the ticket itself does not have: the browser storage is shared with the Dashboard Sheet
  const extra = ['Remarks', 'Dev Remarks', 'Dev Plan', 'QA Release Week', 'IOP Name', 'Temp Sol Given By'];
  const tickets = result.tickets.map(t => ({
    ...t,
    rawRow: Object.fromEntries(extra.filter(k => t.rawRow[k] !== undefined).map(k => [k, t.rawRow[k]])),
  }));
  return { tickets, meta: result.fileMeta };
}

// The last data, also when the browser storage is full
let current: TargetDateData | null | undefined;

function keep(data: TargetDateData, stored: StoredTargetDates): void {
  current = data;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  } catch (err) {
    localStorage.removeItem(STORAGE_KEY); // never keep an older sheet; the cloud copy is loaded next time
    console.warn('[TargetDates] Could not cache data:', err);
  }
  window.dispatchEvent(new CustomEvent(TARGET_DATE_EVENT));
}

/** Saves an upload and shares it with the other users. False when it could not be shared. */
export function saveTargetDates(data: TargetDateData): Promise<boolean> {
  const stored = store(data);
  keep(data, stored);
  return uploadPortalJson('portal/target-dates.json', stored);
}

export function saveTargetDatesFromCloud(stored: StoredTargetDates): void {
  if (stored?.meta && Array.isArray(stored.tickets)) keep(revive(stored), stored);
}

export function loadTargetDates(): TargetDateData | null {
  if (current !== undefined) return current;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    current = raw ? revive(JSON.parse(raw) as StoredTargetDates) : null;
  } catch {
    current = null;
  }
  return current;
}
