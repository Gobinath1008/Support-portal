import * as XLSX from 'xlsx';

export const PAGE3_MODULES = ['FA', 'BD', 'DMS', 'General', 'HR', 'PI', 'PCE', 'PM'];

export const PAGE4_MODULES = [
  'Accounts Management',
  'Business Development',
  'Document Management System',
  'General',
  'Human Resource',
  'Procurement & Inventory',
  'Project Cost Estimation',
  'Project Management',
  'Universal',
];

const MONTH_LABELS = {
  '01': 'January',
  '02': 'February',
  '03': 'March',
  '04': 'April',
  '05': 'May',
  '06': 'June',
  '07': 'July',
  '08': 'August',
  '09': 'September',
  '10': 'October',
  '11': 'November',
  '12': 'December',
};

function normalizeMonthCode(raw) {
  if (raw === null || raw === undefined) return '';
  const s = String(raw).trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  if (lower === '8' || lower === '08' || lower.startsWith('aug')) return '08';
  if (lower === '9' || lower === '09' || lower.startsWith('sep')) return '09';
  if (lower === '10' || lower.startsWith('oct')) return '10';
  if (/^\d{1,2}$/.test(s)) return s.padStart(2, '0');
  for (const [code, name] of Object.entries(MONTH_LABELS)) {
    if (lower.startsWith(name.toLowerCase().slice(0, 3))) return code;
  }
  return s;
}

function toNumber(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val).replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function sheetToRows(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
}

function findHeaderRow(rows, requiredTokens) {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const row = rows[i].map((cell) => String(cell ?? '').trim());
    const joined = row.join(' ').toLowerCase();
    if (requiredTokens.every((t) => joined.includes(t.toLowerCase()))) {
      return { index: i, headers: row };
    }
  }
  return null;
}

function parseSummaryPivot(rows, modules, headerTokens) {
  const headerInfo = findHeaderRow(rows, headerTokens);
  if (!headerInfo) return null;

  const { index: headerIdx, headers } = headerInfo;
  const monthColIdx = headers.findIndex((h) => h.toLowerCase().includes('raised month') || h.toLowerCase() === 'month');
  const totalColIdx = headers.findIndex((h) => h.toLowerCase() === 'grand total' || h.toLowerCase() === 'total');

  const moduleColMap = {};
  modules.forEach((mod) => {
    const idx = headers.findIndex((h) => h.toLowerCase() === mod.toLowerCase());
    if (idx !== -1) moduleColMap[mod] = idx;
  });

  const monthRows = [];
  let grandTotalRow = null;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

    const labelRaw = monthColIdx !== -1 ? String(row[monthColIdx] ?? '').trim() : String(row[0] ?? '').trim();
    if (!labelRaw) continue;

    if (labelRaw.toLowerCase().includes('grand total')) {
      const counts = {};
      let sum = 0;
      modules.forEach((mod) => {
        const val = moduleColMap[mod] !== undefined ? toNumber(row[moduleColMap[mod]]) : 0;
        counts[mod] = val;
        sum += val;
      });
      const total = totalColIdx !== -1 ? toNumber(row[totalColIdx]) : sum;
      grandTotalRow = { label: 'Grand Total', counts, total };
      break;
    }

    const monthCode = normalizeMonthCode(labelRaw);
    if (!['08', '09', '10'].includes(monthCode)) continue;

    const counts = {};
    let rowSum = 0;
    modules.forEach((mod) => {
      const val = moduleColMap[mod] !== undefined ? toNumber(row[moduleColMap[mod]]) : 0;
      counts[mod] = val;
      rowSum += val;
    });
    const total = totalColIdx !== -1 && row[totalColIdx] !== '' ? toNumber(row[totalColIdx]) : rowSum;

    monthRows.push({
      monthCode,
      monthName: MONTH_LABELS[monthCode] || labelRaw,
      counts,
      total,
    });
  }

  if (monthRows.length === 0) return null;

  // Sort Aug -> Sep -> Oct
  monthRows.sort((a, b) => a.monthCode.localeCompare(b.monthCode));

  if (!grandTotalRow) {
    const counts = {};
    let total = 0;
    modules.forEach((mod) => {
      counts[mod] = monthRows.reduce((acc, mr) => acc + (mr.counts[mod] || 0), 0);
      total += counts[mod];
    });
    grandTotalRow = { label: 'Grand Total', counts, total };
  }

  return { monthRows, grandTotalRow, metadata: extractTopMetadata(rows, headerIdx) };
}

function extractTopMetadata(rows, headerIdx) {
  const meta = {};
  for (let i = 0; i < headerIdx; i++) {
    const r = rows[i];
    if (r && r[0] && r[1] !== undefined && String(r[0]).trim()) {
      const k = String(r[0]).trim();
      const v = String(r[1]).trim();
      if (v) meta[k] = v;
    }
  }
  return meta;
}

function parsePointsData(workbook) {
  const sheetName = workbook.SheetNames.find((n) => n.toLowerCase() === 'points');
  if (!sheetName) return null;

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  return rows;
}

function parseDateToISO(rawVal, fallbackYear, fallbackMonth, fallbackDay) {
  if (typeof rawVal === 'number' && rawVal > 20000 && rawVal < 80000) {
    // Excel serial date
    const utcDays = Math.floor(rawVal - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  const s = String(rawVal ?? '').trim();
  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  // Match YYYY-MM-DD
  const ymd = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (ymd) {
    const [, yyyy, mm, dd] = ymd;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  // Fallback using Raised Year, Raised Month, and Raised Date (day of month)
  if (fallbackYear && fallbackMonth) {
    const yyyy = fallbackYear.length === 2 ? `20${fallbackYear}` : fallbackYear;
    const dd = /^\d{1,2}$/.test(String(fallbackDay ?? '').trim())
      ? String(fallbackDay).trim().padStart(2, '0')
      : '01';
    return `${yyyy}-${fallbackMonth}-${dd}`;
  }
  return '';
}

function buildNormalizedRecords(workbook, pointsRows) {
  if (!pointsRows || pointsRows.length === 0) return [];

  // Build Temp Sol lookup from Sheet11
  const tempSolLookup = new Map();
  const tempSheetName = workbook.SheetNames.find((n) => {
    const rows = sheetToRows(workbook, n).slice(0, 5);
    return rows.some((r) => r.some((c) => String(c).toLowerCase().includes('temp sol given')));
  });
  if (tempSheetName) {
    const tempRows = XLSX.utils.sheet_to_json(workbook.Sheets[tempSheetName], { defval: '' });
    for (const r of tempRows) {
      const tno = String(r['Ticket No'] ?? '').trim();
      if (!tno) continue;
      const solRaw = String(r['Temp Sol Given'] ?? '').trim().toLowerCase();
      tempSolLookup.set(tno, solRaw.startsWith('yes') ? 'given' : 'pending');
    }
  }

  const records = [];
  for (const r of pointsRows) {
    const y = String(r['Raised Year'] ?? '').trim();
    const m = normalizeMonthCode(r['Raised Month']);
    const ry = String(r['Rel Year'] ?? '').trim();
    const rm = normalizeMonthCode(r['Rel Month']);
    if (!y && !m && !ry && !rm) continue;

    const tno = String(r['Ticket No'] ?? '').trim();
    // SheetJS names duplicate 'Raised Date' column as 'Raised Date_1'
    const fullDateRaw = r['Raised Date_1'] ?? '';
    const dayRaw = r['Raised Date'] ?? '';
    const d = parseDateToISO(fullDateRaw, y, m, dayRaw);
    const rd = r['Released Date'] ? parseDateToISO(r['Released Date'], ry, rm, '') : '';

    records.push({
      tno,
      y,
      m,
      d,
      ry,
      rm,
      rd,
      mod: String(r['Module'] ?? '').trim(),
      iop: String(r['IOP Code'] ?? '').trim(),
      rcr: String(r['Rootcause Reason'] ?? r['Root Cause Reason'] ?? '').trim(),
      nat: String(r['Nature'] ?? '').trim(),
      st: String(r['Status'] ?? '').trim(),
      ts: String(r['Ticket Status'] ?? '').trim(),
      rs: String(r['Rel Status'] ?? '').trim(),
      rel: String(r['Released Date'] ?? '').trim(),
      ls: String(r['Live Stoppage'] ?? '').trim(),
      act: String(r['Action'] ?? '').trim(),
      tempSolutionCol: String(r['Temp Solution'] ?? '').trim(),
      cl: String(r['Client'] ?? '').trim(),
      tempSol: tno ? tempSolLookup.get(tno) || null : null,
    });
  }
  return records;
}

function buildReleaseStatus(pointsRows) {
  if (!pointsRows || pointsRows.length === 0) {
    return null;
  }

  // Filter to Raised Year 26 and Months 08-10 if present, otherwise use all
  const scoped = pointsRows.filter((r) => {
    const yr = String(r['Raised Year'] ?? '').trim();
    const mo = normalizeMonthCode(r['Raised Month']);
    return yr === '26' && ['08', '09', '10'].includes(mo);
  });

  const targetRows = scoped.length > 0 ? scoped : pointsRows;

  let released = 0;
  let readyForRelease = 0;
  let pending = 0;
  const relStatusBreakdown = {};

  for (const r of targetRows) {
    const ticketStatus = String(r['Ticket Status'] ?? '').trim().toLowerCase();
    const status = String(r['Status'] ?? '').trim().toLowerCase();
    const relStatus = String(r['Rel Status'] ?? '').trim() || 'Unspecified';

    relStatusBreakdown[relStatus] = (relStatusBreakdown[relStatus] || 0) + 1;

    if (ticketStatus === 'closed' || status === 'closed' || String(r['Released Date'] ?? '').trim() !== '') {
      released += 1;
    } else if (
      ticketStatus === 'solved' ||
      ticketStatus === 'to be verified' ||
      ticketStatus.includes('qa verification') ||
      ticketStatus === 'internal verification'
    ) {
      readyForRelease += 1;
    } else {
      pending += 1;
    }
  }

  return {
    total: targetRows.length,
    released,
    readyForRelease,
    pending,
    scopeLabel: scoped.length > 0 ? 'Raised Year 26 (Aug–Oct)' : 'All Points',
    relStatusBreakdown: Object.entries(relStatusBreakdown)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  };
}

function buildTempSolutionSummary(workbook, pointsRows) {
  const sheetName = workbook.SheetNames.find((n) => {
    const rows = sheetToRows(workbook, n).slice(0, 5);
    return rows.some((r) => r.some((c) => String(c).toLowerCase().includes('temp sol given')));
  });

  if (!sheetName) return null;

  const tempRows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' });
  if (tempRows.length === 0) return null;

  const ticketMonthMap = new Map();
  if (pointsRows) {
    for (const r of pointsRows) {
      const tno = String(r['Ticket No'] ?? '').trim();
      if (!tno) continue;
      const yr = String(r['Raised Year'] ?? '').trim();
      const mo = normalizeMonthCode(r['Raised Month']);
      if (mo) {
        ticketMonthMap.set(tno, { yr, mo });
      }
    }
  }

  const byMonth = new Map();

  for (const r of tempRows) {
    const tno = String(r['Ticket No'] ?? '').trim();
    if (!tno) continue;
    const solRaw = String(r['Temp Sol Given'] ?? '').trim().toLowerCase();
    const isGiven = solRaw.startsWith('yes');

    const info = ticketMonthMap.get(tno);
    const key = info ? `${info.yr || '??'}-${info.mo}` : 'Unmapped';
    const label = info
      ? `${MONTH_LABELS[info.mo] || info.mo}${info.yr ? ` '${info.yr}` : ''}`
      : 'Unmapped';

    if (!byMonth.has(key)) {
      byMonth.set(key, { key, label, pending: 0, given: 0, total: 0 });
    }
    const entry = byMonth.get(key);
    if (isGiven) entry.given += 1;
    else entry.pending += 1;
    entry.total += 1;
  }

  const rows = Array.from(byMonth.values()).sort((a, b) => a.key.localeCompare(b.key));
  const totals = rows.reduce(
    (acc, r) => ({
      pending: acc.pending + r.pending,
      given: acc.given + r.given,
      total: acc.total + r.total,
    }),
    { pending: 0, given: 0, total: 0 }
  );

  return { rows, totals, sourceSheet: sheetName };
}

function buildPage5ActionPlan(workbook, pointsRows) {
  const padamNotes = [];
  const utaNotes = [];
  const batchNotes = [];

  // Scan Sheet8 notes if available
  const sheet8 = workbook.SheetNames.find((n) => n.toLowerCase() === 'sheet8');
  if (sheet8) {
    const rows = sheetToRows(workbook, sheet8);
    for (const r of rows) {
      for (const cell of r) {
        const text = String(cell ?? '').trim();
        if (!text || text.length < 10) continue;
        const lower = text.toLowerCase();
        if (lower.includes('padam')) padamNotes.push(text);
        if (lower.includes('uta')) utaNotes.push(text);
        if (lower.includes('batch') || lower.includes('live batch')) batchNotes.push(text);
      }
    }
  }

  // Scan Task Details key points row if available
  const taskSheet = workbook.SheetNames.find((n) => n.toLowerCase() === 'task details');
  if (taskSheet) {
    const rows = sheetToRows(workbook, taskSheet);
    for (let i = 0; i < Math.min(rows.length, 25); i++) {
      for (const cell of rows[i]) {
        const text = String(cell ?? '').trim();
        if (!text || text.length < 10) continue;
        const lower = text.toLowerCase();
        if (lower.includes('padam') && !padamNotes.includes(text)) padamNotes.push(text);
        if (lower.includes('uta') && !utaNotes.includes(text)) utaNotes.push(text);
        if (lower.includes('batch') && !batchNotes.includes(text)) batchNotes.push(text);
      }
    }
  }

  // Padam ticket stats from Points if available
  let padamStats = null;
  if (pointsRows && pointsRows.length > 0) {
    const padamTickets = pointsRows.filter((r) =>
      String(r['Client'] ?? '').toLowerCase().includes('padam')
    );
    if (padamTickets.length > 0) {
      const openCount = padamTickets.filter(
        (r) => String(r['Status'] ?? '').trim().toLowerCase() !== 'closed'
      ).length;
      padamStats = {
        totalTickets: padamTickets.length,
        openTickets: openCount,
        closedTickets: padamTickets.length - openCount,
      };
    }
  }

  return {
    actions: [
      {
        id: 'padam',
        title: 'Padam',
        description: 'Action plan for next milestone.',
        notes: padamNotes.slice(0, 5),
        stats: padamStats,
      },
      {
        id: 'uta',
        title: 'UTA Target Date',
        description: 'Follow-up action plan for the already shared UTA target date.',
        notes: utaNotes.slice(0, 5),
        stats: null,
      },
      {
        id: 'batch',
        title: 'After Batch Release',
        description: 'Concrete action plan regarding issues after batch release.',
        notes: batchNotes.slice(0, 5),
        stats: null,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// "As On Date Support Status" workbook: ticket data lives in the
// "Support Analysis" sheet (no Points / Sheet2 / Sheet4 / Sheet11).
// Columns are mapped to the same record shape the Points sheet produces.
// ---------------------------------------------------------------------------
function findSheet(workbook, name) {
  return workbook.SheetNames.find((n) => n.toLowerCase().trim() === name.toLowerCase());
}

// 2026 -> '26'; 1900 / blank / 0 (not released yet) -> ''
function toShortYear(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === '0' || s === '1900') return '';
  if (/^\d{4}$/.test(s)) return s.slice(2);
  return s;
}

// Support Analysis has more Nature values than the Daily Basis (Points) sheet.
// Group them the same way the Daily Basis sheet does, so the counts match.
const NATURE_GROUP = {
  logical: 'Defect',
  performance: 'Defect',
  'missed during test execution': 'Defect',
  'due to impact of solved points': 'Defect',
  'uta new requirement': 'Change Request',
  'uta change request': 'Change Request',
};

export function groupNature(raw) {
  const s = String(raw ?? '').trim();
  const key = s.toLowerCase().replace(/\s+/g, ' ');
  return NATURE_GROUP[key] || s;
}

function buildRecordsFromSupportAnalysis(workbook, saSheetName) {
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[saSheetName], { defval: '' });

  // Temp Sol status per ticket from "Tickets Details" -> Temp Sol Given (Yes / No)
  const tempSolLookup = new Map();
  const tdName = findSheet(workbook, 'tickets details');
  if (tdName) {
    const tdRows = XLSX.utils.sheet_to_json(workbook.Sheets[tdName], { defval: '' });
    for (const r of tdRows) {
      const tno = String(r['Ticket No'] ?? '').trim();
      const sol = String(r['Temp Sol Given'] ?? '').trim().toLowerCase();
      if (!tno || !sol) continue;
      tempSolLookup.set(tno, sol.startsWith('yes') ? 'given' : 'pending');
    }
  }

  const records = [];
  for (const r of rows) {
    const tno = String(r['Ticket No'] ?? '').trim();
    const y = toShortYear(r['Raised Year']);
    const m = normalizeMonthCode(r['Raised Month']);
    const ry = toShortYear(r['Rel Year']);
    const rm = ry ? normalizeMonthCode(r['Release Month']) : '';
    if (!tno && !y && !m) continue;

    const releasedRaw = r['Released Date'];
    const hasRelease = releasedRaw !== '' && releasedRaw !== null && releasedRaw !== undefined;
    const tempSolCol = String(r['Temp Solution'] ?? '').trim();
    const saTempGiven = String(r['Temp Sol Given'] ?? '').trim().toLowerCase();

    let tempSol = tno ? tempSolLookup.get(tno) || null : null;
    if (!tempSol && (tempSolCol.toLowerCase() === 'yes' || saTempGiven.startsWith('y'))) {
      tempSol = 'given';
    }

    records.push({
      tno,
      y,
      m,
      // 'Raised Date' = full date, 'Raise Date' = day of month
      d: parseDateToISO(r['Raised Date'], y, m, r['Raise Date']),
      ry,
      rm,
      rd: hasRelease ? parseDateToISO(releasedRaw, ry, rm, r['Release Date']) : '',
      mod: String(r['Module'] ?? '').trim(),
      iop: String(r['IOP Code'] ?? '').trim(),
      rcr: String(r['Rootcause Reason'] ?? r['Root Cause Reason'] ?? '').trim(),
      nat: groupNature(r['Nature']),
      st: String(r['Status'] ?? '').trim(),
      ts: String(r['Ticket Status'] ?? '').trim(),
      // No "Rel Status" column here; Current Dep (Support Pending, QA Pending...) is the closest
      rs: String(r['Current Dep'] ?? '').trim(),
      rel: hasRelease ? String(releasedRaw).trim() : '',
      ls: String(r['Live Stoppage'] ?? '').trim(),
      act: String(r['Action'] ?? '').trim(),
      tempSolutionCol: tempSolCol,
      cl: String(r['Client'] ?? '').trim(),
      tempSol,
    });
  }
  return records;
}

export async function parseExcelFile(file) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (!['xlsx', 'xls'].includes(ext)) {
    throw new Error('Invalid file type. Please upload an .xlsx or .xls Excel file.');
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  return parseSupportReviewWorkbook(workbook, { name: file.name, size: file.size });
}

// Build Support Review data from a workbook that is already read
// (used by the main Dashboard upload, so the file is read only once).
export function parseSupportReviewWorkbook(workbook, file) {
  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded Excel file contains no worksheets.');
  }

  const warnings = [];

  // As On Date workbook: use the Support Analysis sheet (only when there is no Points sheet)
  const saSheetName = findSheet(workbook, 'support analysis');
  if (saSheetName && !findSheet(workbook, 'points')) {
    const records = buildRecordsFromSupportAnalysis(workbook, saSheetName);
    if (records.length === 0) {
      throw new Error('The Support Analysis sheet has no ticket rows.');
    }
    if (!findSheet(workbook, 'tickets details')) {
      warnings.push('Tickets Details sheet not found; Temp Sol status is taken from Support Analysis only.');
    }
    return {
      fileName: file.name,
      fileSize: file.size,
      uploadedAt: new Date().toISOString(),
      sheetNames: workbook.SheetNames,
      sourceSheet: saSheetName,
      warnings,
      records,
      page3: { summary: null, kpis: null, releaseStatus: null, tempSolution: null },
      page4: { summary: null, kpis: null },
      page5: buildPage5ActionPlan(workbook, null),
    };
  }

  // 1. Parse Page 3 Defect Summary (prefer Sheet2, else scan for FA/BD/PI/PM)
  let page3Pivot = null;
  const sheet2Name = workbook.SheetNames.find((n) => n.toLowerCase() === 'sheet2');
  if (sheet2Name) {
    page3Pivot = parseSummaryPivot(sheetToRows(workbook, sheet2Name), PAGE3_MODULES, ['Raised Month', 'FA']);
  }
  if (!page3Pivot) {
    for (const name of workbook.SheetNames) {
      const candidate = parseSummaryPivot(sheetToRows(workbook, name), PAGE3_MODULES, ['Raised Month', 'FA', 'PI']);
      if (candidate) {
        page3Pivot = candidate;
        break;
      }
    }
  }
  if (!page3Pivot) {
    warnings.push('Could not locate the Page 3 Defect Summary table (Sheet2).');
  }

  // 2. Parse Page 4 Raised Summary (prefer Sheet4, else scan for Accounts Management / Procurement)
  let page4Pivot = null;
  const sheet4Name = workbook.SheetNames.find((n) => n.toLowerCase() === 'sheet4');
  if (sheet4Name) {
    page4Pivot = parseSummaryPivot(sheetToRows(workbook, sheet4Name), PAGE4_MODULES, [
      'Raised Month',
      'Accounts Management',
    ]);
  }
  if (!page4Pivot) {
    for (const name of workbook.SheetNames) {
      const candidate = parseSummaryPivot(sheetToRows(workbook, name), PAGE4_MODULES, [
        'Raised Month',
        'Accounts Management',
      ]);
      if (candidate) {
        page4Pivot = candidate;
        break;
      }
    }
  }
  if (!page4Pivot) {
    warnings.push('Could not locate the Page 4 Raised Summary table (Sheet4).');
  }

  if (!page3Pivot && !page4Pivot) {
    throw new Error(
      'Unable to find expected Defect Summary or Raised Summary tables in this workbook. Please upload a valid Tactive Support Excel file.'
    );
  }

  // 3. Parse Points & Sheet11 for Release Status, Temp Solution Summary, and Page 5 context
  const pointsRows = parsePointsData(workbook);
  if (!pointsRows) {
    warnings.push('Points sheet not found; Release Status and ticket-level details may be unavailable.');
  }

  const releaseStatus = buildReleaseStatus(pointsRows);
  const tempSolution = buildTempSolutionSummary(workbook, pointsRows);
  if (!tempSolution) {
    warnings.push('Temporary Solution sheet (Sheet11) not found.');
  }

  const page5 = buildPage5ActionPlan(workbook, pointsRows);
  const records = buildNormalizedRecords(workbook, pointsRows);

  // Build Page 3 KPIs
  let page3Kpis = null;
  if (page3Pivot) {
    const aug = page3Pivot.monthRows.find((m) => m.monthCode === '08')?.total ?? 0;
    const sep = page3Pivot.monthRows.find((m) => m.monthCode === '09')?.total ?? 0;
    const oct = page3Pivot.monthRows.find((m) => m.monthCode === '10')?.total ?? 0;
    const diff = oct - aug;
    const pctChange = aug > 0 ? (diff / aug) * 100 : null;
    page3Kpis = { aug, sep, oct, diff, pctChange, grandTotal: page3Pivot.grandTotalRow.total };
  }

  // Build Page 4 KPIs
  let page4Kpis = null;
  if (page4Pivot) {
    const aug = page4Pivot.monthRows.find((m) => m.monthCode === '08')?.total ?? 0;
    const sep = page4Pivot.monthRows.find((m) => m.monthCode === '09')?.total ?? 0;
    const oct = page4Pivot.monthRows.find((m) => m.monthCode === '10')?.total ?? 0;
    const diff = oct - aug;
    const pctChange = aug > 0 ? (diff / aug) * 100 : null;
    page4Kpis = {
      totalRaised: page4Pivot.grandTotalRow.total,
      aug,
      sep,
      oct,
      diff,
      pctChange,
    };
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    uploadedAt: new Date().toISOString(),
    sheetNames: workbook.SheetNames,
    warnings,
    records,
    page3: {
      summary: page3Pivot,
      kpis: page3Kpis,
      releaseStatus,
      tempSolution,
    },
    page4: {
      summary: page4Pivot,
      kpis: page4Kpis,
    },
    page5,
  };
}
