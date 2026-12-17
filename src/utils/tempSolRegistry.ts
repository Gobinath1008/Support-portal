import * as XLSX from 'xlsx';
import { uploadPortalJson } from './cloudSync';

export interface TempSolRegistryRow {
  slNo: string;
  ticketNo: string;
  description: string;
  availableHotfix: string;
  fileType: string;
  fileVersion: string;
  receivedTeam: string;
  receivedResource: string;
  clientName: string;
  mailSubject: string;
  spName: string;
  remark: string;
}

export interface TempSolRegistryData {
  rows: TempSolRegistryRow[];
  sheetName: string;
  updatedAt: string;
}

const STORAGE_KEY = 'it_portal_temp_sol_registry_v1';
export const TEMP_SOL_REGISTRY_EVENT = 'temp-sol-registry-updated';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Header aliases (sheet has typos like "Availble Hotfix")
const FIELD_ALIASES: Record<keyof TempSolRegistryRow, string[]> = {
  slNo: ['slno', 'sno', 'srno'],
  ticketNo: ['ticketno', 'ticketnumber', 'ticket'],
  description: ['description', 'detail', 'details'],
  availableHotfix: ['availblehotfix', 'availablehotfix', 'hotfix'],
  fileType: ['filetype'],
  fileVersion: ['fileversion', 'version'],
  receivedTeam: ['receivedteam', 'team'],
  receivedResource: ['receivedresource', 'resource'],
  clientName: ['clientname', 'client'],
  mailSubject: ['mailsubject', 'subject'],
  spName: ['spname', 'sp'],
  remark: ['remark', 'remarks'],
};

function findRegistrySheet(workbook: XLSX.WorkBook): string | null {
  const byName = workbook.SheetNames.find(n => {
    const k = norm(n);
    return k.includes('tempsol') && k.includes('regist');
  });
  if (byName) return byName;
  // Fallback: header row containing Hotfix + Client Name + File Type
  for (const n of workbook.SheetNames) {
    const ws = workbook.Sheets[n];
    if (!ws) continue;
    const first = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', range: 0 })[0] || [];
    const keys = first.map(c => norm(String(c)));
    if (keys.some(k => k.includes('hotfix')) && keys.includes('clientname') && keys.includes('filetype')) return n;
  }
  return null;
}

export function extractTempSolRegistry(workbook: XLSX.WorkBook): TempSolRegistryData | null {
  const sheetName = findRegistrySheet(workbook);
  if (!sheetName) return null;
  const raw = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], { header: 1, defval: '' });
  const headerIdx = raw.findIndex(r => r.some(c => norm(String(c)) === 'ticketno'));
  if (headerIdx < 0) return null;
  const headers = raw[headerIdx].map(c => norm(String(c)));

  const colOf: Partial<Record<keyof TempSolRegistryRow, number>> = {};
  (Object.keys(FIELD_ALIASES) as (keyof TempSolRegistryRow)[]).forEach(field => {
    for (const alias of FIELD_ALIASES[field]) {
      const i = headers.indexOf(alias);
      if (i >= 0) {
        colOf[field] = i;
        break;
      }
    }
  });

  const rows: TempSolRegistryRow[] = [];
  raw.slice(headerIdx + 1).forEach(r => {
    const get = (f: keyof TempSolRegistryRow) => {
      const i = colOf[f];
      return i === undefined ? '' : String(r[i] ?? '').trim();
    };
    const row = Object.fromEntries(
      (Object.keys(FIELD_ALIASES) as (keyof TempSolRegistryRow)[]).map(f => [f, get(f)])
    ) as unknown as TempSolRegistryRow;
    if (!row.ticketNo && !row.clientName && !row.description) return;
    rows.push(row);
  });

  return { rows, sheetName, updatedAt: new Date().toISOString() };
}

export function saveTempSolRegistryFromWorkbook(workbook: XLSX.WorkBook): void {
  try {
    const data = extractTempSolRegistry(workbook);
    if (!data) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(TEMP_SOL_REGISTRY_EVENT));
    // Share with other users/laptops (same as the main session data)
    void uploadPortalJson('portal/temp-sol-registry.json', data);
  } catch {
    // Registry is optional; never block the main upload
  }
}

/** Save registry data that came from the cloud (no re-upload). */
export function saveTempSolRegistryFromCloud(data: TempSolRegistryData): void {
  try {
    if (!data || !Array.isArray(data.rows)) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(TEMP_SOL_REGISTRY_EVENT));
  } catch {
    // ignore
  }
}

export function loadTempSolRegistry(): TempSolRegistryData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TempSolRegistryData) : null;
  } catch {
    return null;
  }
}
