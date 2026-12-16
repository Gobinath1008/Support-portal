import * as XLSX from 'xlsx';
import { EscalationTicket, EscalationDay, EscalationFileMeta } from '../types/escalation';
import { Ticket } from '../types/ticket';
import { isEscalationExcludedStatus } from './statusUtils';
import { formatDateToDisplay } from './excelParser';

const STORAGE_KEY_PREFIX = 'tactive_escalation_data_';

export function loadEscalationData(day: EscalationDay): {
  tickets: EscalationTicket[];
  meta: EscalationFileMeta | null;
} {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${day}`);
    if (!raw) return { tickets: [], meta: null };
    const loaded = JSON.parse(raw);
    return { tickets: loaded.tickets || [], meta: loaded.meta };
  } catch {
    return { tickets: [], meta: null };
  }
}

export function saveEscalationData(
  day: EscalationDay,
  tickets: EscalationTicket[],
  meta: EscalationFileMeta | null
): void {
  try {
    localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${day}`,
      JSON.stringify({ tickets, meta })
    );
  } catch (err) {
    console.error('Failed to save escalation data:', err);
  }
}

// Helper to normalize strings for header matching
function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatExcelDate(val: any): string {
  if (!val) return '';
  if (val instanceof Date) {
    return val.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  if (typeof val === 'number') {
    // Excel serial number
    const date = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(date.getTime())) {
      return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  }
  return String(val).trim();
}

function parseEscalationSheet(
  worksheet: XLSX.WorkSheet,
  supportMap: Map<string, Ticket>,
  ticketsDetailsMap: Map<string, Ticket>
): { tickets: EscalationTicket[]; rawCount: number } {
  const rows = XLSX.utils.sheet_to_json<Record<string, any>>(worksheet, { defval: '' });
  if (!rows || rows.length === 0) return { tickets: [], rawCount: 0 };

  const result: EscalationTicket[] = [];
  const rawCount = rows.length;

  rows.forEach((row, idx) => {
    const getValue = (...candidateKeys: string[]): string => {
      for (const candidate of candidateKeys) {
        const normCandidate = normalizeKey(candidate);
        for (const rowKey of Object.keys(row)) {
          if (normalizeKey(rowKey) === normCandidate) {
            return String(row[rowKey] ?? '').trim();
          }
        }
      }
      return '';
    };

    const getDateValue = (...candidateKeys: string[]): string => {
      for (const candidate of candidateKeys) {
        const normCandidate = normalizeKey(candidate);
        for (const rowKey of Object.keys(row)) {
          if (normalizeKey(rowKey) === normCandidate) {
            return formatExcelDate(row[rowKey]);
          }
        }
      }
      return '';
    };

    const rawTicketNo = getValue('ticket no', 'ticketno', 'ticket number', 'tkt no');
    const rawSlNo = getValue('sl no', 'slno', 's no', 'sl');
    const rawDescCheck = getValue('description', 'detail', 'details', 'remarks');
    const rawClientCheck = getValue('client', 'customer', 'client name');
    if (!rawTicketNo && !rawSlNo && !rawDescCheck && !rawClientCheck) return;

    const ticketNo = rawTicketNo || '—';
    const key = rawTicketNo ? rawTicketNo.toLowerCase().trim() : '';
    const saMatch = key ? supportMap.get(key) : undefined;
    const tdMatch = key ? ticketsDetailsMap.get(key) : undefined;

    // Skip if Support Analysis status is in To be Verified, Clarified, Closed, Scenario Awaited, Hold, Duplicate, Cancelled
    if (saMatch && isEscalationExcludedStatus(saMatch.status)) return;

    const slNo = rawSlNo || (idx + 1);
    const region = getValue('region', 'reg', 'zone') || '—';
    const client = getValue('client', 'customer', 'client name') || tdMatch?.client || saMatch?.client || '—';
    const type = getValue('type', 'ticket type', 'category') || '—';
    const rawPriority = getValue('priority', 'prio') || 'Medium';
    const escalatedOn = getDateValue('escalated on', 'escalated date', 'escalation date') || '—';
    const ticketRaisedDate = getDateValue('ticket raised date', 'raised date', 'created date') || tdMatch?.raisedDateFormatted || saMatch?.raisedDateFormatted || '—';
    const description = getValue('description', 'detail', 'details', 'remarks') || tdMatch?.details || '—';
    const responsibleTeam = getValue('responsible team', 'team', 'assigned team') || '—';
    const rawCurrentDept = getValue('current department', 'cur department', 'department') || '—';
    const rawStatus = getValue('status', 'ticket status') || 'Open';
    const rawCurrentStatus = getValue('current status', 'cur status') || rawStatus;
    const module = getValue('module', 'mod') || tdMatch?.module || saMatch?.module || '—';
    const rawTargetDate = getDateValue('target date', 'dev target date') || '—';
    const costcenterTeamRemarks = getValue('costcenter team remarks', 'costcenter remarks', 'cc remarks') || '—';
    const operationsTeamRemarks = getValue('operations team remarks', 'ops remarks', 'operations remarks') || '—';
    const newTargetDate = getDateValue('new target date', 'revised target date', 'revised date') || '—';



    // Priority from Support Analysis 'Priority' (Low/High/Critical) first
    const priority = saMatch?.priority || tdMatch?.priority || rawPriority;
    const publishDateStr = tdMatch?.publishDate ? formatDateToDisplay(tdMatch.publishDate) : '—';
    const targetDate = publishDateStr;

    const currentDept = saMatch?.assignedDepartment || tdMatch?.assignedDepartment || saMatch?.department || rawCurrentDept;
    const currentStatus = saMatch?.status || tdMatch?.ticketStatus || rawCurrentStatus;
    const action = saMatch?.supActionTakenTime || tdMatch?.supActionTakenTime || '';
    const isMatchedWithMain = Boolean(saMatch || tdMatch);

    result.push({
      slNo,
      region,
      ticketNo,
      client,
      type,
      priority,
      escalatedOn,
      ticketRaisedDate,
      description,
      responsibleTeam,
      currentDepartment: currentDept,
      status: rawStatus,
      currentStatus,
      module,
      targetDate,
      costcenterTeamRemarks,
      operationsTeamRemarks,
      newTargetDate,
      action,
      isMatchedWithMain,
    });
  });

  return { tickets: result, rawCount };
}

export async function parseEscalationWorkbook(
  file: File,
  mainTickets: Ticket[] = [],
  fallbackDay: EscalationDay = 'wednesday',
  ticketsDetailsAll: Ticket[] = []
): Promise<{
  success: boolean;
  wednesday?: { tickets: EscalationTicket[]; meta: EscalationFileMeta };
  friday?: { tickets: EscalationTicket[]; meta: EscalationFileMeta };
  error?: string;
}> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return {
        success: false,
        error: 'Uploaded workbook contains no visible worksheets.',
      };
    }

    const supportMap = new Map<string, Ticket>();
    mainTickets.forEach(t => {
      if (t.ticketNo) {
        supportMap.set(t.ticketNo.toLowerCase().trim(), t);
      }
    });

    const ticketsDetailsMap = new Map<string, Ticket>();
    ticketsDetailsAll.forEach(t => {
      if (t.ticketNo) {
        ticketsDetailsMap.set(t.ticketNo.toLowerCase().trim(), t);
      }
    });

    const uploadedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const wedSheetName = workbook.SheetNames.find(n => n.toLowerCase().includes('wednesday'));
    const friSheetName = workbook.SheetNames.find(n => n.toLowerCase().includes('friday'));

    const result: {
      success: boolean;
      wednesday?: { tickets: EscalationTicket[]; meta: EscalationFileMeta };
      friday?: { tickets: EscalationTicket[]; meta: EscalationFileMeta };
      error?: string;
    } = { success: true };

    if (wedSheetName && workbook.Sheets[wedSheetName]) {
      const { tickets, rawCount } = parseEscalationSheet(workbook.Sheets[wedSheetName], supportMap, ticketsDetailsMap);
      result.wednesday = {
        tickets,
        meta: { fileName: file.name, uploadedAt, recordCount: tickets.length, rawRecordCount: rawCount },
      };
    }

    if (friSheetName && workbook.Sheets[friSheetName]) {
      const { tickets, rawCount } = parseEscalationSheet(workbook.Sheets[friSheetName], supportMap, ticketsDetailsMap);
      result.friday = {
        tickets,
        meta: { fileName: file.name, uploadedAt, recordCount: tickets.length, rawRecordCount: rawCount },
      };
    }

    // Fallback if workbook doesn't have Wednesday/Friday named sheets
    if (!result.wednesday && !result.friday) {
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const { tickets, rawCount } = parseEscalationSheet(firstSheet, supportMap, ticketsDetailsMap);
      if (tickets.length === 0 && rawCount === 0) {
        return {
          success: false,
          error: 'The uploaded worksheet contains no valid escalation data rows.',
        };
      }
      result[fallbackDay] = {
        tickets,
        meta: { fileName: file.name, uploadedAt, recordCount: tickets.length, rawRecordCount: rawCount },
      };
    }

    return result;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Failed to parse Excel file. Please ensure it is a valid .xlsx file.',
    };
  }
}

export async function parseEscalationExcel(
  file: File,
  mainTickets: Ticket[] = []
): Promise<{
  success: boolean;
  tickets: EscalationTicket[];
  meta: EscalationFileMeta;
  error?: string;
}> {
  const res = await parseEscalationWorkbook(file, mainTickets, 'wednesday');
  const chosen = res.wednesday || res.friday;
  if (!res.success || !chosen) {
    return {
      success: false,
      tickets: [],
      meta: { fileName: file.name, uploadedAt: '', recordCount: 0 },
      error: res.error || 'Failed to parse escalation file.',
    };
  }
  return {
    success: true,
    tickets: chosen.tickets,
    meta: chosen.meta,
  };
}

// Dynamically refresh live synced fields against Support Analysis & Tickets Details
export function syncEscalationWithMainTickets(
  escalationTickets: EscalationTicket[],
  supportTickets: Ticket[],
  ticketsDetailsAll: Ticket[] = []
): EscalationTicket[] {
  const supportMap = new Map<string, Ticket>();
  supportTickets.forEach(t => {
    if (t.ticketNo) supportMap.set(t.ticketNo.toLowerCase().trim(), t);
  });

  const tdMap = new Map<string, Ticket>();
  ticketsDetailsAll.forEach(t => {
    if (t.ticketNo) tdMap.set(t.ticketNo.toLowerCase().trim(), t);
  });

  return escalationTickets
    .filter(e => {
      const key = e.ticketNo.toLowerCase().trim();
      const saMatch = supportMap.get(key);
      if (saMatch && isEscalationExcludedStatus(saMatch.status)) return false;
      return true;
    })
    .map(e => {
      const key = e.ticketNo.toLowerCase().trim();
      const saMatch = supportMap.get(key);
      const tdMatch = tdMap.get(key);
      const publishDateStr = tdMatch?.publishDate ? formatDateToDisplay(tdMatch.publishDate) : '';
      return {
        ...e,
        isMatchedWithMain: Boolean(saMatch || tdMatch),
        priority: saMatch?.priority || tdMatch?.priority || e.priority,
        targetDate: publishDateStr || '—',
        currentStatus: saMatch?.status || tdMatch?.ticketStatus || e.currentStatus,
        currentDepartment: saMatch?.assignedDepartment || tdMatch?.assignedDepartment || saMatch?.department || e.currentDepartment,
        action: saMatch?.supActionTakenTime || tdMatch?.supActionTakenTime || e.action || '',
      };
    });
}

// Export Escalation Tickets to Excel
export function exportEscalationToExcel(tickets: EscalationTicket[], day: EscalationDay): void {
  const exportData = tickets.map(t => ({
    'Sl No': t.slNo,
    'Region': t.region,
    'Ticket No': t.ticketNo,
    'Client': t.client,
    'Type': t.type,
    'Priority': t.priority,
    'Escalated On': t.escalatedOn,
    'Ticket Raised Date': t.ticketRaisedDate,
    'Description': t.description,
    'Responsible Team': t.responsibleTeam,
    'Current Department': t.currentDepartment,
    'Status': t.status,
    'Current Status': t.currentStatus,
    'Action (Live)': t.action || '—',
    'Module': t.module,
    'Target Date': t.targetDate,
    'Costcenter Team Remarks': t.costcenterTeamRemarks,
    'Operations Team Remarks': t.operationsTeamRemarks,
    'New Target Date': t.newTargetDate,
  }));

  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  const sheetTitle = day === 'wednesday' ? 'Wednesday Escalation' : 'Friday Escalation';
  XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  XLSX.writeFile(wb, `Tactive_${sheetTitle.replace(' ', '_')}_Report.xlsx`);
}

// Download Sample Excel Template for Escalation
export function downloadSampleEscalationTemplate(day: EscalationDay): void {
  const sampleData = [
    {
      'Sl No': 1,
      'Region': 'South',
      'Ticket No': 'C3_E_B1008-006562',
      'Client': 'ELEGANT BUILDERS',
      'Type': 'Live',
      'Priority': 'High',
      'Escalated On': '2026-11-20',
      'Ticket Raised Date': '2026-11-15',
      'Description': 'Quantity booking issue in purchase voucher',
      'Responsible Team': 'Development',
      'Current Department': 'Dev Pending',
      'Status': 'Open',
      'Current Status': 'Development - To be Started',
      'Module': 'Project Management',
      'Target Date': '2026-11-28',
      'Costcenter Team Remarks': 'Urgent client requirement for month close',
      'Operations Team Remarks': 'Followed up with lead developer',
      'New Target Date': '2026-11-30',
    },
    {
      'Sl No': 2,
      'Region': 'North',
      'Ticket No': 'C3_E_B1116-002042',
      'Client': 'SHESHNARAYAN CONSTRUCTIONS',
      'Type': 'Live',
      'Priority': 'Medium',
      'Escalated On': '2026-11-22',
      'Ticket Raised Date': '2026-11-18',
      'Description': 'GST invoice print format customization required',
      'Responsible Team': 'Product',
      'Current Department': 'Product Pending',
      'Status': 'In Progress',
      'Current Status': 'Product - To be discussed',
      'Module': 'Accounts',
      'Target Date': '2026-12-05',
      'Costcenter Team Remarks': 'Billing is blocked on client site',
      'Operations Team Remarks': 'Discussed with product owner',
      'New Target Date': '2026-12-08',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);
  const wb = XLSX.utils.book_new();
  const dayName = day === 'wednesday' ? 'Wednesday' : 'Friday';
  XLSX.utils.book_append_sheet(wb, ws, `${dayName} Escalation Template`);
  XLSX.writeFile(wb, `Tactive_${dayName}_Escalation_Template.xlsx`);
}
