import * as XLSX from 'xlsx';
import { saveTempSolRegistryFromWorkbook } from './tempSolRegistry';
import { ingestSupportReviewWorkbook } from '../support-review/utils/sharedData';
import { Ticket, ValidationResult, FileMeta, TargetDateAuditEntry } from '../types/ticket';
import { isExcludedStatus } from './statusUtils';

// Normalize header text for fuzzy matching: lowercase, strip punctuation, collapse whitespace
export function normalizeHeader(header: string): string {
  if (!header) return '';
  return header
    .toString()
    .toLowerCase()
    .replace(/[_\-]+/g, ' ')
    .replace(/[^\w\s#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Alias lookup maps
const ALIAS_MAP: Record<string, string[]> = {
  ticketNo: ['ticket no', 'ticket id', 'ticket #', 'ticket number', 'id', 'ticketid', 'ticket_no'],
  raisedDate: ['raised date', 'raise date', 'created date', 'date raised', 'open date', 'logged date', 'created on', 'date created'],
  priority: [
    'priority type',
    'priority_type',
    'prioritytype',
    'type of priority',
    'priority',
    'severity',
    'priority level',
  ],
  department: ['department', 'dept', 'requesting department', 'current dep', 'cur department', 'current department'],
  assignedDepartment: ['assigned department', 'assigned dept', 'current department', 'cur department', 'current dep'],
  client: ['client', 'client name', 'customer', 'account name', 'customer name'],
  module: ['module', 'application', 'component', 'app module'],
  supportResource: ['support resource', 'assigned to', 'owner', 'support engineer', 'assignee', 'engineer', 'responsible'],
  status: ['ticket status', 'status', 'current status'],
  details: ['ticket details', 'description', 'issue description', 'summary', 'problem description', 'detail', 'ticket detail', 'issue detail', 'problem detail'],
  temporarySolution: [
    'temp sol given',
    'temp sol',
    'temp solution given',
    'temp solution',
    'temporary solution given',
    'temporary solution',
    'temp sol provided',
    'workaround',
    'workaround given',
    'interim solution',
    'temp workaround',
    'is temp sol given',
    'temp sol status',
    'temp sol y n',
    'temp solution y n',
  ],
  reopened: ['reopened', 'reopen count', 'is reopened', 're opened', 'if reopen', 'reopen', 'reopen status', 'is reopen', 'reopened count'],
  liveStoppage: [
    'live stoppage',
    'live stopage',
    'stoppage',
    'stopage',
    'work stoppage',
    'work stopage',
    'production stoppage',
    'production stopage',
    'business stoppage',
    'business stopage',
    'is stoppage',
    'is stopage',
    'is live stoppage',
    'is live stopage',
    'stoppage y n',
    'stopage y n',
    'live stoppage y n',
    'live stopage y n',
    'stoppage status',
    'stopage status',
  ],
  devTargetDate: ['dev target date', 'development target date', 'dev target', 'dev due date', 'target date dev'],
  devRevisedDate: ['dev revised date', 'dev revised target date', 'revised dev date', 'dev revision date', 'revised target date dev', 'dev 1 revised date', 'dev 2 revised date', 'dev1 revised date', 'dev2 revised date', 'dev revised 1', 'development revised date'],
  qaTargetDate: ['qa target date', 'qa due date', 'testing target date', 'qa target', 'target date qa'],
  qaRevisedDate: ['qa revised date', 'qa revised target date', 'revised qa date', 'qa revision date', 'revised target date qa', 'qa 1 revised date', 'qa 2 revised date', 'qa1 revised date', 'qa2 revised date', 'qa revised 1', 'quality assurance revised date'],
  slNo: ['sl no', 'slno', 'serial no', 's no', 'sno', 'sl'],
  supActionTakenTime: [
    'sup action taken time',
    'action taken time',
    'support action taken time',
    'action time',
    'support action time',
    'action',
    'action taken',
    'sup action',
    'support action',
    'initial sup respond time',
  ],
  dev1TargetDate: ['dev 1 target date', 'dev1 target date', 'dev 1 target', 'dev 1 targetdate', 'dev 1'],
  dev1RevisedDate: ['dev 1 revised date', 'dev1 revised date', 'dev 1 revised', 'dev 1 reviseddate', 'dev 1 rev'],
  dev2TargetDate: ['dev 2 target date', 'dev2 target date', 'dev 2 target', 'dev 2 targetdate', 'dev 2'],
  dev2RevisedDate: ['dev 2 revised date', 'dev2 revised date', 'dev 2 revised', 'dev 2 reviseddate', 'dev 2 rev'],
  qa1TargetDate: ['qa 1 target date', 'qa1 target date', 'qa 1 target', 'qa 1 targetdate', 'qa 1'],
  qa1RevisedDate: ['qa 1 revised date', 'qa1 revised date', 'qa 1 revised', 'qa 1 reviseddate', 'qa 1 rev'],
  qa2TargetDate: ['qa 2 target date', 'qa2 target date', 'qa 2 target', 'qa 2 targetdate', 'qa 2'],
  qa2RevisedDate: ['qa 2 revised date', 'qa2 revised date', 'qa 2 revised', 'qa 2 reviseddate', 'qa 2 rev'],
};

// Standard optional column names to check for friendly warnings
const STANDARD_OPTIONAL_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'priority', label: 'Priority' },
  { key: 'department', label: 'Department' },
  { key: 'assignedDepartment', label: 'Assigned Department' },
  { key: 'client', label: 'Client' },
  { key: 'module', label: 'Module' },
  { key: 'supportResource', label: 'Support Resource' },
  { key: 'status', label: 'Ticket Status' },
  { key: 'details', label: 'Ticket Details' },
  { key: 'temporarySolution', label: 'Temporary Solution' },
  { key: 'reopened', label: 'Reopened' },
  { key: 'devTargetDate', label: 'Dev Target Date' },
  { key: 'devRevisedDate', label: 'Dev Revised Date' },
  { key: 'qaTargetDate', label: 'QA Target Date' },
  { key: 'qaRevisedDate', label: 'QA Revised Date' },
];

/**
 * Normalizes any date input (serial number, Date object, ISO string, or localized string)
 * to local midnight: 00:00:00.000.
 * Also supports ISO week strings like "Week 50", "Week 48", "Week No -40", etc.,
 * converting them to the Friday of that week using referenceYear (defaults to 2026/current year).
 * Strictly guards against V8 Date.parse glitches where strings like "Week 50" become year 1950.
 */
export function parseDateToMidnight(val: unknown, referenceYear?: number): Date | null {
  if (val === null || val === undefined || val === '') return null;

  let d: Date | null = null;

  if (val instanceof Date) {
    if (isNaN(val.getTime())) return null;
    d = new Date(val.getFullYear(), val.getMonth(), val.getDate(), 0, 0, 0, 0);
    return d.getFullYear() >= 2000 ? d : null;
  }

  if (typeof val === 'number') {
    // Excel serial date code
    try {
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        if (parsed.y >= 2000) {
          return new Date(parsed.y, parsed.m - 1, parsed.d, 0, 0, 0, 0);
        }
      }
    } catch {
      // fallback calculation
      const utcDays = Math.floor(val - 25569);
      const utcMs = utcDays * 86400 * 1000;
      const raw = new Date(utcMs);
      const yr = raw.getUTCFullYear();
      if (yr >= 2000) {
        return new Date(yr, raw.getUTCMonth(), raw.getUTCDate(), 0, 0, 0, 0);
      }
    }
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;

    // 1. Check for "Week XX", "Week No -XX", "Week No XX" (e.g. "Week 50", "Week 48", "Week No -40", "week 27")
    const weekMatch = trimmed.match(/^week\s*(?:no)?\s*[-:]?\s*(\d{1,2})$/i);
    if (weekMatch) {
      const weekNum = parseInt(weekMatch[1], 10);
      if (weekNum >= 1 && weekNum <= 53) {
        const year = referenceYear && referenceYear >= 2000 ? referenceYear : 2026;
        // In ISO 8601, Jan 4th is always in Week 1
        const jan4 = new Date(year, 0, 4);
        const jan4Day = jan4.getDay() || 7; // 1 = Mon, 7 = Sun
        const week1Monday = new Date(year, 0, 4 - (jan4Day - 1));
        // Target Friday of that week (standard business milestone): + (weekNum - 1) * 7 + 4 days
        const targetFriday = new Date(week1Monday.getTime() + ((weekNum - 1) * 7 + 4) * 86400000);
        return new Date(targetFriday.getFullYear(), targetFriday.getMonth(), targetFriday.getDate(), 0, 0, 0, 0);
      }
    }

    // 2. Numeric string check (e.g. "45762")
    if (/^\d{5}$/.test(trimmed)) {
      const num = parseInt(trimmed, 10);
      return parseDateToMidnight(num, referenceYear);
    }

    // 3. DD/MM/YYYY or DD-MM-YYYY or DD MM YYYY
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[\/\-\s](\d{1,2})[\/\-\s](\d{4})$/);
    if (ddmmyyyy) {
      const day = parseInt(ddmmyyyy[1], 10);
      const month = parseInt(ddmmyyyy[2], 10) - 1;
      const year = parseInt(ddmmyyyy[3], 10);
      if (year >= 2000) {
        const testDate = new Date(year, month, day, 0, 0, 0, 0);
        if (!isNaN(testDate.getTime())) return testDate;
      }
    }

    // 4. YYYY-MM-DD
    const yyyymmdd = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (yyyymmdd) {
      const year = parseInt(yyyymmdd[1], 10);
      const month = parseInt(yyyymmdd[2], 10) - 1;
      const day = parseInt(yyyymmdd[3], 10);
      if (year >= 2000) {
        const testDate = new Date(year, month, day, 0, 0, 0, 0);
        if (!isNaN(testDate.getTime())) return testDate;
      }
    }

    // 5. Try standard Date.parse ONLY if not a week string or pure words like "Later"
    if (!/week/i.test(trimmed) && !/^[a-zA-Z\s\-]+$/.test(trimmed)) {
      const timestamp = Date.parse(trimmed);
      if (!isNaN(timestamp)) {
        const raw = new Date(timestamp);
        if (raw.getFullYear() >= 2000) {
          return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate(), 0, 0, 0, 0);
        }
      }
    }
  }

  return null;
}

export function formatDateToDisplay(date: Date | null): string {
  if (!date || isNaN(date.getTime()) || date.getFullYear() < 2000) return '—';
  const day = String(date.getDate()).padStart(2, '0');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = monthNames[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

// Convert a Date to local YYYY-MM-DD string without timezone/UTC shift
export function formatDateToYMD(date: Date | null | undefined): string {
  if (!date || isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * targetDatesOnly = the As on Date Sheet of the Target Date Management page: target dates come from their own columns in
 * Tickets Details, "Week n" from the sheet's QA Release Date tab, and no other page's data is touched.
 */
export async function parseExcelFile(file: File, { targetDatesOnly = false } = {}): Promise<ValidationResult> {
  // Step 1: File Type Check
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.xls')) {
    return {
      isValid: false,
      error: 'Unsupported file format. Please select an .xlsx or .xls file.',
      warnings: [],
      tickets: [],
      rawHeaders: [],
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  // Read without cellDates: true so Excel serial numbers stay exact (avoids UTC/10s rounding shifting dates by -1 day)
  // Target dates: only the tabs needed (the As on sheet also has tabs with client passwords, they are never read)
  const onlyTabs = targetDatesOnly
    ? XLSX.read(arrayBuffer, { type: 'array', bookSheets: true }).SheetNames.filter(n =>
        ['support analysis', 'tickets details', 'qa release date'].includes(n.toLowerCase().trim()))
    : undefined;
  const workbook = XLSX.read(arrayBuffer, { type: 'array', sheets: onlyTabs });
  // Side data: Client-wise Temp Sol Registry sheet (optional)
  if (!targetDatesOnly) saveTempSolRegistryFromWorkbook(workbook);
  // Side data: Support Review dashboard uses the same uploaded file (Support Analysis sheet).
  // Runs after this upload finishes so the Dashboard is not slowed down.
  if (!targetDatesOnly) setTimeout(() => ingestSupportReviewWorkbook(workbook, file), 0);

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    return {
      isValid: false,
      error: 'The uploaded Excel file contains no worksheets.',
      warnings: [],
      tickets: [],
      rawHeaders: [],
    };
  }

  // Helper to check if a sheet's first 10 rows contain Ticket No and Raised Date
  const detectSheetHeader = (rows: unknown[][]) => {
    const scanLimit = Math.min(10, rows.length);
    for (let i = 0; i < scanLimit; i++) {
      const row = rows[i];
      if (!Array.isArray(row)) continue;
      const rowHeaders = row.map(cell => (cell ? String(cell).trim() : ''));
      const normalizedHeaders = rowHeaders.map(normalizeHeader);
      const hasTicketNo = normalizedHeaders.some(h => ALIAS_MAP.ticketNo.some(alias => h === alias || h.includes(alias)));
      const hasRaisedDate = normalizedHeaders.some(h => ALIAS_MAP.raisedDate.some(alias => h === alias || h.includes(alias)));
      if (hasTicketNo && hasRaisedDate) {
        return { headerRowIndex: i, detectedHeaders: rowHeaders };
      }
    }
    return null;
  };

  interface SheetCandidate {
    name: string;
    sheet: XLSX.WorkSheet;
    rawRows: unknown[][];
    headerRowIndex: number;
    detectedHeaders: string[];
  }

  const validCandidates: SheetCandidate[] = [];
  let firstNonEmpty: { name: string; sheet: XLSX.WorkSheet; rawRows: unknown[][] } | null = null;

  for (const name of workbook.SheetNames) {
    // Tabs of the Reopen Status page (they hold UTA tickets too) and the Temp Sol Analysis / Support Live Stoppage TAT pages: never the ticket list
    if (['reopen sheet', 'not counted', 'temp sol analysis', 'support live stoppage tat'].includes(name.toLowerCase().trim())) continue;
    const sheet = workbook.Sheets[name];
    if (!sheet || !sheet['!ref']) continue;

    // Quick header-only check strictly on top 10 rows for fast multi-sheet scanning
    const decoded = XLSX.utils.decode_range(sheet['!ref']);
    const topRange = {
      s: decoded.s,
      e: {
        r: Math.min(decoded.e.r, decoded.s.r + 9),
        c: Math.min(decoded.e.c, decoded.s.c + 120),
      },
    };
    const previewRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, range: topRange });
    const headerInfo = detectSheetHeader(previewRows);

    if (headerInfo) {
      validCandidates.push({
        name,
        sheet,
        rawRows: [],
        headerRowIndex: headerInfo.headerRowIndex,
        detectedHeaders: headerInfo.detectedHeaders,
      });
    } else if (!firstNonEmpty && previewRows.some(r => Array.isArray(r) && r.some(c => c !== null && c !== undefined && c !== ''))) {
      firstNonEmpty = { name, sheet, rawRows: previewRows };
    }
  }

  const ensureCandidateRows = (c: SheetCandidate): SheetCandidate => {
    if (c.rawRows.length === 0) {
      c.rawRows = XLSX.utils.sheet_to_json<unknown[]>(c.sheet, { header: 1, raw: false, dateNF: 'yyyy-mm-dd' });
    }
    return c;
  };

  if (validCandidates.length === 0) {
    // Check if this is a standalone exported 'Audit Log' Excel workbook
    const auditOnlyName = workbook.SheetNames.find(n => n.toLowerCase().trim() === 'audit log');
    if (auditOnlyName && workbook.Sheets[auditOnlyName]) {
      const auditRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[auditOnlyName], { defval: '' });
      const labelToField: Record<string, string> = {
        'dev 1 target date': 'dev1TargetDate',
        'dev 1 revised date': 'dev1RevisedDate',
        'dev 2 target date': 'dev2TargetDate',
        'dev 2 revised date': 'dev2RevisedDate',
        'qa 1 target date': 'qa1TargetDate',
        'qa 1 revised date': 'qa1RevisedDate',
        'qa 2 target date': 'qa2TargetDate',
        'qa 2 revised date': 'qa2RevisedDate',
      };
      const auditEntries: Array<TargetDateAuditEntry & { ticketNo: string }> = [];
      auditRows.forEach((row, idx) => {
        const tNo = String(row['Ticket No'] || '').trim();
        if (!tNo) return;
        const fieldLabel = String(row['Milestone'] || '').trim();
        const fieldKey = String(row['Field Key'] || labelToField[fieldLabel.toLowerCase()] || '').trim();
        if (!fieldKey) return;
        const prevRaw = String(row['Previous Value'] || '').trim();
        const nextRaw = String(row['Updated Target'] || '').trim();
        const teamRaw = String(row['Team'] || 'Dev').trim();
        const team: TargetDateAuditEntry['team'] =
          teamRaw === 'QA' || teamRaw === 'Support' || teamRaw === 'Admin' ? teamRaw : 'Dev';

        auditEntries.push({
          id: String(row['Audit ID'] || `imp-${idx}-${Date.now()}`),
          ticketNo: tNo,
          field: fieldKey,
          fieldLabel: fieldLabel || fieldKey,
          oldValue: prevRaw && prevRaw.toLowerCase() !== 'not set' ? prevRaw : null,
          newValue: nextRaw || null,
          updatedBy: String(row['Modified By'] || 'User').trim(),
          team,
          timestamp: String(row['Date & Time'] || '').trim(),
        });
      });

      return {
        isValid: true,
        warnings: [],
        tickets: [],
        rawHeaders: [],
        isAuditLogOnly: true,
        auditEntries,
      };
    }

    if (!firstNonEmpty) {
      return {
        isValid: false,
        error: 'The uploaded Excel file contains only empty sheets.',
        warnings: [],
        tickets: [],
        rawHeaders: [],
      };
    }
    return {
      isValid: false,
      error: `Missing required column(s): Ticket No, Raised Date. Checked ${workbook.SheetNames.length} sheet(s) in workbook.`,
      warnings: [],
      tickets: [],
      rawHeaders: [],
    };
  }

  const findByPattern = (patterns: string[]) =>
    validCandidates.find(c => patterns.some(p => c.name.toLowerCase().includes(p)));

  const ticketsDetailsCandidate = findByPattern(['tickets details', 'ticket details', 'tkt details']);
  const supportAnalysisCandidate = findByPattern(['support analysis']);

  // "Week 45" -> its date in the QA Release Date tab (Week No, Date). The first row of a week counts.
  const weekDates = new Map<number, Date>();
  const weekOf = (v: unknown) => Number(String(v ?? '').trim().match(/^week\s*(?:no)?\s*[-:]?\s*(\d{1,2})$/i)?.[1] ?? 0);
  const weekTab = targetDatesOnly && workbook.SheetNames.find(n => n.toLowerCase().trim() === 'qa release date');
  if (weekTab && workbook.Sheets[weekTab]) {
    XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[weekTab], { header: 1, raw: true }).forEach(row => {
      const [week, date] = [weekOf(row[0]), parseDateToMidnight(row[1])];
      if (week && date && !weekDates.has(week)) weekDates.set(week, date);
    });
  }
  const parseTargetDate = (v: unknown, refYear?: number) => {
    if (weekDates.size > 0 && weekOf(v)) return weekDates.get(weekOf(v)) ?? null;
    // typed with a short year: 17/09/26
    const short = targetDatesOnly && typeof v === 'string' ? v.trim().replace(/^(\d{1,2}[/-]\d{1,2}[/-])(\d{2})$/, '$120$2') : v;
    return parseDateToMidnight(short, refYear);
  };

  // Helper to parse a single valid sheet candidate into Ticket[]
  const parseSheetCandidate = (candidate: SheetCandidate, suppressTargetWarnings = false) => {
    const { sheet, rawRows, headerRowIndex, detectedHeaders } = candidate;
    const headerMapping: Record<string, number> = {};
    const rawDataObjects = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true });

    const normalizedDetected = detectedHeaders.map(normalizeHeader);
    Object.keys(ALIAS_MAP).forEach(canonicalKey => {
      const aliases = ALIAS_MAP[canonicalKey];
      for (const alias of aliases) {
        const idx = normalizedDetected.findIndex(colHeader => colHeader === alias);
        if (idx !== -1) {
          headerMapping[canonicalKey] = idx;
          break;
        }
      }
      if (headerMapping[canonicalKey] === undefined) {
        for (const alias of aliases) {
          const idx = normalizedDetected.findIndex(colHeader => colHeader && colHeader.includes(alias));
          if (idx !== -1) {
            headerMapping[canonicalKey] = idx;
            break;
          }
        }
      }
    });

    const warnings: string[] = [];
    const targetAndReopenKeys = new Set(['reopened', 'devTargetDate', 'devRevisedDate', 'qaTargetDate', 'qaRevisedDate']);
    STANDARD_OPTIONAL_FIELDS.forEach(field => {
      if (suppressTargetWarnings && targetAndReopenKeys.has(field.key)) return;
      if (headerMapping[field.key] === undefined) {
        warnings.push(`Optional column '${field.label}' was not detected; values will default to blank.`);
      }
    });

    const tickets: Ticket[] = [];
    const recentTickets: Ticket[] = [];
    const allRowsTickets: Ticket[] = [];
    const excludedTicketNos: string[] = [];
    const rawHeaders = detectedHeaders.filter(h => h.trim().length > 0);
    const now = new Date();
    const sevenDaysAgoMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7, 0, 0, 0, 0).getTime();

    const raiseDateColIdx = normalizedDetected.findIndex(h => h === 'raise date' || h === 'raised date');
    const raisedMonthColIdx = normalizedDetected.findIndex(h => h === 'raised month' || h === 'raise month');
    const raisedYearColIdx = normalizedDetected.findIndex(h => h === 'raised year' || h === 'raise year');
    const releaseDateColIdx = normalizedDetected.findIndex(h => h === 'release date' || h === 'rel date');
    const releaseMonthColIdx = normalizedDetected.findIndex(h => h === 'release month' || h === 'rel month');
    const releaseYearColIdx = normalizedDetected.findIndex(h => h === 'rel year' || h === 'release year');
    const genericTargetDateColIdx = normalizedDetected.findIndex(h => h === 'target date' || h === 'targetdate');
    const priorityDateColIdx = normalizedDetected.findIndex(h => h === 'priority date' || h === 'prioritydate');
    const publishDateColIdx = normalizedDetected.findIndex(h => h === 'publish date' || h === 'publishdate');

    const parseMonthIndex = (val: unknown): number | null => {
      if (val === null || val === undefined || val === '') return null;
      const num = Number(val);
      if (!isNaN(num) && num >= 1 && num <= 12) return Math.floor(num) - 1;
      const s = String(val).toLowerCase().trim();
      const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const idx = months.findIndex(m => s.startsWith(m));
      return idx !== -1 ? idx : null;
    };

    for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
      const stringRow = rawRows[r];
      const rawRowObj = rawDataObjects[r];
      if (!Array.isArray(stringRow)) continue;

      const isEmpty = stringRow.every(c => c === null || c === undefined || String(c).trim() === '');
      if (isEmpty) continue;

      const getRawValue = (colIdx: number | undefined) => {
        if (colIdx === undefined) return '';
        if (Array.isArray(rawRowObj) && rawRowObj[colIdx] !== undefined && rawRowObj[colIdx] !== null) {
          return rawRowObj[colIdx];
        }
        return stringRow[colIdx] ?? '';
      };

      const getStringValue = (colIdx: number | undefined) => {
        if (colIdx === undefined) return '';
        const val = stringRow[colIdx];
        if (val === null || val === undefined) return '';
        return String(val).trim();
      };

      const ticketNoVal = getStringValue(headerMapping.ticketNo);
      if (!ticketNoVal) continue;

      let parsedRaisedDate: Date | null = null;
      if (raiseDateColIdx !== -1 && raisedMonthColIdx !== -1 && raisedYearColIdx !== -1) {
        const dayNum = Number(getRawValue(raiseDateColIdx));
        const monthIdx = parseMonthIndex(getRawValue(raisedMonthColIdx));
        const yearNum = Number(getRawValue(raisedYearColIdx));
        if (!isNaN(dayNum) && dayNum >= 1 && dayNum <= 31 && monthIdx !== null && !isNaN(yearNum) && yearNum >= 2000) {
          const d = new Date(yearNum, monthIdx, Math.floor(dayNum), 0, 0, 0, 0);
          if (!isNaN(d.getTime()) && d.getDate() === Math.floor(dayNum)) {
            parsedRaisedDate = d;
          }
        }
      }
      if (!parsedRaisedDate) {
        parsedRaisedDate = parseDateToMidnight(getRawValue(headerMapping.raisedDate));
      }
      const refYear = parsedRaisedDate ? parsedRaisedDate.getFullYear() : undefined;

      const rawRow: Record<string, unknown> = {};
      detectedHeaders.forEach((header, idx) => {
        const cleanHeader = header.replace(/\u00A0/g, '').trim();
        if (cleanHeader) {
          const val = getRawValue(idx);
          if (val !== '' && val !== null && val !== undefined) {
            rawRow[cleanHeader] = val;
          }
        }
      });

      const closedRaw = rawRow['Closed Date'] ?? rawRow['Close Date'];
      const closedDateYMD = closedRaw ? formatDateToYMD(parseDateToMidnight(closedRaw, refYear)) : '';
      const releasedRaw = rawRow['Released Date'];
      const releasedDateYMD = releasedRaw ? formatDateToYMD(parseDateToMidnight(releasedRaw, refYear)) : '';
      const lastUpdRaw = rawRow['Last Updated Date'] ?? rawRow['Last Update Date'] ?? rawRow['Last Updated On'];
      const lastUpdParsed = lastUpdRaw ? parseDateToMidnight(lastUpdRaw, refYear) : null;
      const lastUpdatedFormatted = lastUpdParsed ? formatDateToDisplay(lastUpdParsed) : (lastUpdRaw ? String(lastUpdRaw).trim() : '');

      const statusVal = getStringValue(headerMapping.status) || 'Open';
      const rawStatusCol = rawRow['Status'] ? String(rawRow['Status']).trim() : '';
      const isRowExcluded = isExcludedStatus(statusVal) || Boolean(rawStatusCol && isExcludedStatus(rawStatusCol));
      const effectiveStatusLower = (rawStatusCol || statusVal).toLowerCase().trim();
      const isOpenOrClosed = effectiveStatusLower === 'open' || effectiveStatusLower === 'closed' || effectiveStatusLower === 'close';
      const isRecentRow = Boolean(parsedRaisedDate && parsedRaisedDate.getTime() >= sevenDaysAgoMs);

      if (isRowExcluded) {
        excludedTicketNos.push(ticketNoVal.toLowerCase().trim());
      }

      let parsedReleaseDate: Date | null = null;
      if (releaseDateColIdx !== -1 && releaseMonthColIdx !== -1 && releaseYearColIdx !== -1) {
        const dayNum = Number(getRawValue(releaseDateColIdx));
        const monthIdx = parseMonthIndex(getRawValue(releaseMonthColIdx));
        const yearNum = Number(getRawValue(releaseYearColIdx));
        if (!isNaN(dayNum) && dayNum >= 1 && dayNum <= 31 && monthIdx !== null && !isNaN(yearNum) && yearNum >= 2000) {
          const d = new Date(yearNum, monthIdx, Math.floor(dayNum), 0, 0, 0, 0);
          if (!isNaN(d.getTime()) && d.getDate() === Math.floor(dayNum)) {
            parsedReleaseDate = d;
          }
        }
      }
      const parsedGenericTarget = genericTargetDateColIdx !== -1 ? parseDateToMidnight(getRawValue(genericTargetDateColIdx), refYear) : null;
      const parsedPriorityDate = priorityDateColIdx !== -1 ? parseDateToMidnight(getRawValue(priorityDateColIdx), refYear) : null;
      const parsedPublishDate = publishDateColIdx !== -1 ? parseDateToMidnight(getRawValue(publishDateColIdx), refYear) : null;

      const parsedDevTarget = parseTargetDate(getRawValue(headerMapping.devTargetDate), refYear) ?? parsedGenericTarget ?? parsedReleaseDate;
      const parsedDevRevised = parseTargetDate(getRawValue(headerMapping.devRevisedDate), refYear);
      const parsedQaTarget = parseTargetDate(getRawValue(headerMapping.qaTargetDate), refYear);
      const parsedQaRevised = parseTargetDate(getRawValue(headerMapping.qaRevisedDate), refYear);

      const parsedDev1Target = parseTargetDate(getRawValue(headerMapping.dev1TargetDate), refYear) ?? parsedDevTarget;
      const parsedDev1Revised = parseTargetDate(getRawValue(headerMapping.dev1RevisedDate), refYear) ?? parsedDevRevised;
      const parsedDev2Target = parseTargetDate(getRawValue(headerMapping.dev2TargetDate), refYear);
      const parsedDev2Revised = parseTargetDate(getRawValue(headerMapping.dev2RevisedDate), refYear);
      const parsedQa1Target = parseTargetDate(getRawValue(headerMapping.qa1TargetDate), refYear) ?? parsedQaTarget;
      const parsedQa1Revised = parseTargetDate(getRawValue(headerMapping.qa1RevisedDate), refYear) ?? parsedQaRevised;
      const parsedQa2Target = parseTargetDate(getRawValue(headerMapping.qa2TargetDate), refYear);
      const parsedQa2Revised = parseTargetDate(getRawValue(headerMapping.qa2RevisedDate), refYear);

      const slNoVal = getStringValue(headerMapping.slNo) || String(r - headerRowIndex);
      const supActionTakenTimeVal = getStringValue(headerMapping.supActionTakenTime);

      let rawLiveStoppage = getStringValue(headerMapping.liveStoppage);
      if (!rawLiveStoppage) {
        for (const [key, val] of Object.entries(rawRow)) {
          if (!val) continue;
          const norm = normalizeHeader(key);
          if (norm.includes('stopage') || norm.includes('stoppage')) {
            rawLiveStoppage = String(val).trim();
            break;
          }
        }
      }

      let priorityVal = getStringValue(headerMapping.priority);
      if (!priorityVal) {
        for (const [key, val] of Object.entries(rawRow)) {
          if (!val) continue;
          const norm = normalizeHeader(key);
          if (norm === 'priority type' || norm === 'priority' || norm.includes('priority')) {
            priorityVal = String(val).trim();
            break;
          }
        }
      }
      if (!priorityVal) priorityVal = 'Medium';

      const checkAffirmative = (v: string): boolean => {
        const lower = v.toLowerCase().trim();
        if (['yes', 'y', 'true', '1', 'live stoppage', 'live stopage', 'stoppage', 'stopage'].includes(lower)) {
          return true;
        }
        if ((lower.includes('stoppage') || lower.includes('stopage')) && !lower.includes('no') && !lower.includes('non') && !lower.includes('not')) {
          return true;
        }
        return false;
      };

      const hasLiveStoppageColumn = headerMapping.liveStoppage !== undefined;
      const isPriorityLiveStoppage = ['live stoppage', 'live stopage'].includes(priorityVal.toLowerCase().trim());
      const isLiveStop = isPriorityLiveStoppage || (hasLiveStoppageColumn && checkAffirmative(rawLiveStoppage));

      let rawTempSolution = getStringValue(headerMapping.temporarySolution);
      if (!rawTempSolution) {
        for (const [key, val] of Object.entries(rawRow)) {
          if (!val) continue;
          const norm = normalizeHeader(key);
          if (norm.includes('temp sol') || norm.includes('temp solution') || norm.includes('temporary solution') || norm.includes('workaround')) {
            rawTempSolution = String(val).trim();
            break;
          }
        }
      }

      const parsedTicket: Ticket = {
        slNo: slNoVal,
        ticketNo: ticketNoVal,
        raisedDate: parsedRaisedDate,
        raisedDateFormatted: formatDateToDisplay(parsedRaisedDate),
        priorityDate: parsedPriorityDate,
        publishDate: parsedPublishDate,
        priority: priorityVal,
        priorityType: priorityVal,
        department: getStringValue(headerMapping.department) || 'General',
        assignedDepartment: getStringValue(headerMapping.assignedDepartment) || getStringValue(headerMapping.department) || 'General',
        client: getStringValue(headerMapping.client) || 'Internal',
        module: getStringValue(headerMapping.module) || 'General',
        iopCode: String(rawRow['IOP Code'] ?? rawRow['IOP'] ?? '').trim(),
        nature: String(rawRow['Nature'] ?? '').trim(),
        rootcauseReason: String(rawRow['Rootcause Reason'] ?? rawRow['Root Cause Reason'] ?? '').trim(),
        supportResource: getStringValue(headerMapping.supportResource) || 'Unassigned',
        supActionTakenTime: supActionTakenTimeVal || (rawRow['Sup Action Taken Time'] ? String(rawRow['Sup Action Taken Time']) : undefined),
        status: rawStatusCol || statusVal,
        ticketStatus: statusVal,
        details: getStringValue(headerMapping.details),
        temporarySolution: rawTempSolution,
        reopened: getStringValue(headerMapping.reopened) || 'No',
        liveStoppage: isLiveStop ? (rawLiveStoppage || 'Yes') : (rawLiveStoppage || 'No'),
        isLiveStoppage: isLiveStop,
        devTargetDate: parsedDevTarget,
        devRevisedDate: parsedDevRevised,
        qaTargetDate: parsedQaTarget,
        qaRevisedDate: parsedQaRevised,
        dev1TargetDate: parsedDev1Target,
        dev1RevisedDate: parsedDev1Revised,
        dev2TargetDate: parsedDev2Target,
        dev2RevisedDate: parsedDev2Revised,
        qa1TargetDate: parsedQa1Target,
        qa1RevisedDate: parsedQa1Revised,
        qa2TargetDate: parsedQa2Target,
        qa2RevisedDate: parsedQa2Revised,
        rawRow,
        closedDateYMD,
        releasedDateYMD,
        pendingPath: String(rawRow['Pending Path'] ?? '').trim(),
        lastUpdatedFormatted,
      };

      if (isRecentRow && isOpenOrClosed) {
        recentTickets.push(parsedTicket);
      }
      if (!isRowExcluded) {
        tickets.push(parsedTicket);
        allRowsTickets.push(parsedTicket);
      } else {
        allRowsTickets.push({ ...parsedTicket, rawRow: {} });
      }
    }

    return { tickets, recentTickets, allRowsTickets, excludedTicketNos, warnings, rawHeaders };
  };

  let finalTickets: Ticket[] = [];
  let finalDailyReportTickets: Ticket[] = [];
  let finalAllSupportTickets: Ticket[] = [];
  let finalTicketsDetailsAll: Ticket[] = [];
  let finalExcludedTicketNos: string[] = [];
  let finalWarnings: string[] = [];
  let finalRawHeaders: string[] = [];
  let activeSheetName = '';

  if (ticketsDetailsCandidate && supportAnalysisCandidate) {
    // Both 'Tickets Details' and 'Support Analysis' exist in this multi-tab workbook!
    // 1. Parse Tickets Details as the master sheet (has all Target Dates, Reopened, Module, etc.)
    const tdResult = parseSheetCandidate(ensureCandidateRows(ticketsDetailsCandidate), false);
    // 2. Parse Support Analysis to merge latest Status, Action & any new open tickets
    const saResult = parseSheetCandidate(ensureCandidateRows(supportAnalysisCandidate), true);

    const saExcludedSet = new Set(saResult.excludedTicketNos.map(n => n.toLowerCase().trim()));
    const saMap = new Map<string, Ticket>();
    saResult.tickets.forEach(t => saMap.set(t.ticketNo.toLowerCase().trim(), t));

    const saTotalRows = saResult.tickets.length + saResult.excludedTicketNos.length;
    const isSaFullMaster = saTotalRows >= tdResult.tickets.length;

    const mergedMap = new Map<string, Ticket>();
    tdResult.tickets.forEach(tdTicket => {
      const key = tdTicket.ticketNo.toLowerCase().trim();
      if (saExcludedSet.has(key)) return;
      const saMatch = saMap.get(key);
      if (saMatch) {
        const dates = targetDatesOnly ? tdTicket : saMatch;
        mergedMap.set(key, {
          ...tdTicket,
          fromTicketsDetails: true,
          // Priority shown in lists comes from Support Analysis 'Priority' (Low/High/Critical);
          // Tickets Details 'Priority Type' stays in priorityType.
          priority: saMatch.priority || tdTicket.priority,
          lastUpdatedFormatted: saMatch.lastUpdatedFormatted || tdTicket.lastUpdatedFormatted,
          closedDateYMD: saMatch.closedDateYMD || tdTicket.closedDateYMD,
          releasedDateYMD: saMatch.releasedDateYMD || tdTicket.releasedDateYMD,
          pendingPath: saMatch.pendingPath,
          status: saMatch.status || tdTicket.status,
          ticketStatus: saMatch.ticketStatus || tdTicket.ticketStatus || tdTicket.status,
          assignedDepartment: saMatch.assignedDepartment || tdTicket.assignedDepartment,
          supActionTakenTime: saMatch.supActionTakenTime || tdTicket.supActionTakenTime,
          priorityDate: tdTicket.priorityDate ?? saMatch.priorityDate,
          publishDate: tdTicket.publishDate ?? saMatch.publishDate,
          devTargetDate: dates.devTargetDate,
          devRevisedDate: dates.devRevisedDate,
          qaTargetDate: dates.qaTargetDate,
          qaRevisedDate: dates.qaRevisedDate,
          dev1TargetDate: dates.dev1TargetDate,
          dev1RevisedDate: dates.dev1RevisedDate,
          dev2TargetDate: dates.dev2TargetDate,
          dev2RevisedDate: dates.dev2RevisedDate,
          qa1TargetDate: dates.qa1TargetDate,
          qa1RevisedDate: dates.qa1RevisedDate,
          qa2TargetDate: dates.qa2TargetDate,
          qa2RevisedDate: dates.qa2RevisedDate,
        });
      } else if (!isSaFullMaster) {
        mergedMap.set(key, { ...tdTicket, fromTicketsDetails: true });
      }
    });

    // Add any new open tickets from Support Analysis that weren't in Tickets Details
    saResult.tickets.forEach(saTicket => {
      const key = saTicket.ticketNo.toLowerCase().trim();
      if (!mergedMap.has(key)) {
        mergedMap.set(key, {
          ...saTicket,
          fromTicketsDetails: false,
          // Support Analysis has only the ticketing system's own Target Date, not the Dev / QA ones
          ...(targetDatesOnly && {
            devTargetDate: null,
            devRevisedDate: null,
            qaTargetDate: null,
            qaRevisedDate: null,
            dev1TargetDate: null,
            dev1RevisedDate: null,
            dev2TargetDate: null,
            dev2RevisedDate: null,
            qa1TargetDate: null,
            qa1RevisedDate: null,
            qa2TargetDate: null,
            qa2RevisedDate: null,
          }),
        });
      }
    });

    finalTickets = Array.from(mergedMap.values());
    finalDailyReportTickets = saResult.recentTickets;
    finalAllSupportTickets = saResult.allRowsTickets;
    finalTicketsDetailsAll = tdResult.allRowsTickets;
    finalExcludedTicketNos = [...tdResult.excludedTicketNos, ...saResult.excludedTicketNos];
    finalWarnings = tdResult.warnings;
    finalRawHeaders = tdResult.rawHeaders;
    activeSheetName = `${ticketsDetailsCandidate.name} + ${supportAnalysisCandidate.name}`;
  } else {
    const selected = ensureCandidateRows(ticketsDetailsCandidate || supportAnalysisCandidate || validCandidates[0]);
    const isOnlySupportAnalysis = Boolean(
      supportAnalysisCandidate && selected.name === supportAnalysisCandidate.name
    );
    const res = parseSheetCandidate(selected, isOnlySupportAnalysis);
    finalTickets = res.tickets;
    finalDailyReportTickets = res.recentTickets;
    finalAllSupportTickets = res.allRowsTickets;
    finalTicketsDetailsAll = res.allRowsTickets;
    finalExcludedTicketNos = res.excludedTicketNos;
    finalWarnings = res.warnings;
    finalRawHeaders = res.rawHeaders;
    activeSheetName = selected.name;
  }

  // If workbook contains an 'Audit Log' sheet (from exported Target Dates Excel), restore audit history onto tickets
  const auditSheetName = workbook.SheetNames.find(n => n.toLowerCase().trim() === 'audit log');
  if (auditSheetName && workbook.Sheets[auditSheetName]) {
    const auditRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[auditSheetName], { defval: '' });
    if (auditRows.length > 0) {
      const auditMap = new Map<string, TargetDateAuditEntry[]>();
      const labelToField: Record<string, string> = {
        'dev 1 target date': 'dev1TargetDate',
        'dev 1 revised date': 'dev1RevisedDate',
        'dev 2 target date': 'dev2TargetDate',
        'dev 2 revised date': 'dev2RevisedDate',
        'qa 1 target date': 'qa1TargetDate',
        'qa 1 revised date': 'qa1RevisedDate',
        'qa 2 target date': 'qa2TargetDate',
        'qa 2 revised date': 'qa2RevisedDate',
      };

      auditRows.forEach((row, idx) => {
        const tNo = String(row['Ticket No'] || '').trim();
        if (!tNo) return;
        const fieldLabel = String(row['Milestone'] || '').trim();
        const fieldKey = String(row['Field Key'] || labelToField[fieldLabel.toLowerCase()] || '').trim();
        if (!fieldKey) return;

        const prevRaw = String(row['Previous Value'] || '').trim();
        const nextRaw = String(row['Updated Target'] || '').trim();
        const teamRaw = String(row['Team'] || 'Dev').trim();
        const team: TargetDateAuditEntry['team'] =
          teamRaw === 'QA' || teamRaw === 'Support' || teamRaw === 'Admin' ? teamRaw : 'Dev';

        const entry: TargetDateAuditEntry = {
          id: String(row['Audit ID'] || `imp-${idx}-${Date.now()}`),
          field: fieldKey,
          fieldLabel: fieldLabel || fieldKey,
          oldValue: prevRaw && prevRaw.toLowerCase() !== 'not set' ? prevRaw : null,
          newValue: nextRaw || null,
          updatedBy: String(row['Modified By'] || 'User').trim(),
          team,
          timestamp: String(row['Date & Time'] || '').trim(),
        };

        const key = tNo.toLowerCase();
        const list = auditMap.get(key) || [];
        list.push(entry);
        auditMap.set(key, list);
      });

      finalTickets = finalTickets.map(t => {
        const importedHistory = auditMap.get(t.ticketNo.toLowerCase().trim());
        if (!importedHistory || importedHistory.length === 0) return t;

        const frozenFields: Record<string, boolean> = {};
        const frozenBy: Record<string, string> = {};
        importedHistory.forEach(h => {
          if (h.newValue) {
            frozenFields[h.field] = true;
            if (!frozenBy[h.field]) {
              frozenBy[h.field] = `${h.updatedBy} (${h.team})`;
            }
          }
        });

        return {
          ...t,
          targetDatesMeta: {
            dev1TargetDate: t.dev1TargetDate,
            dev1RevisedDate: t.dev1RevisedDate,
            dev2TargetDate: t.dev2TargetDate,
            dev2RevisedDate: t.dev2RevisedDate,
            qa1TargetDate: t.qa1TargetDate,
            qa1RevisedDate: t.qa1RevisedDate,
            qa2TargetDate: t.qa2TargetDate,
            qa2RevisedDate: t.qa2RevisedDate,
            frozenFields,
            frozenBy,
            history: importedHistory,
          },
        };
      });
    }
  }

  const fileMeta: FileMeta = {
    fileName: file.name,
    fileSize: file.size,
    recordCount: finalTickets.length,
    uploadedAt: new Date(),
    sheetName: activeSheetName,
  };

  return {
    isValid: true,
    warnings: finalWarnings,
    tickets: finalTickets,
    fileMeta,
    rawHeaders: finalRawHeaders,
    hasTicketsDetails: Boolean(ticketsDetailsCandidate),
    excludedTicketNos: finalExcludedTicketNos,
    dailyReportTickets: finalDailyReportTickets,
    allSupportTickets: finalAllSupportTickets,
    ticketsDetailsAll: finalTicketsDetailsAll,
  };
}
