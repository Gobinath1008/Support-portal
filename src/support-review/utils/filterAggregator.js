export const PAGE3_MODULES = ['FA', 'BD', 'DMS', 'General', 'HR', 'PI', 'PCE', 'PM', 'Execution', 'Universal'];

export const PAGE4_MODULES = [
  'Accounts Management',
  'Business Development',
  'Document Management System',
  'Execution',
  'General',
  'Human Resource',
  'Procurement & Inventory',
  'Project Cost Estimation',
  'Project Management',
  'Universal',
];

export const FULL_TO_SHORT_MODULE = {
  'Accounts Management': 'FA',
  'Business Development': 'BD',
  'Document Management System': 'DMS',
  General: 'General',
  'Human Resource': 'HR',
  'Procurement & Inventory': 'PI',
  'Project Cost Estimation': 'PCE',
  'Project Management': 'PM',
};

export const MONTHS_META = [
  { code: '01', short: 'Jan', name: 'January' },
  { code: '02', short: 'Feb', name: 'February' },
  { code: '03', short: 'Mar', name: 'March' },
  { code: '04', short: 'Apr', name: 'April' },
  { code: '05', short: 'May', name: 'May' },
  { code: '06', short: 'Jun', name: 'June' },
  { code: '07', short: 'Jul', name: 'July' },
  { code: '08', short: 'Aug', name: 'August' },
  { code: '09', short: 'Sep', name: 'September' },
  { code: '10', short: 'Oct', name: 'October' },
  { code: '11', short: 'Nov', name: 'November' },
  { code: '12', short: 'Dec', name: 'December' },
];

export const MONTH_NAME_MAP = Object.fromEntries(MONTHS_META.map((m) => [m.code, m.name]));

export function getAvailableYears(records = []) {
  const set = new Set();
  for (const r of records) {
    if (r.y) set.add(r.y);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getAvailableStatuses(records = []) {
  const set = new Set();
  for (const r of records) {
    if (r.st) set.add(r.st);
  }
  return Array.from(set).sort();
}

export function getAvailableLiveStoppages(records = []) {
  const set = new Set();
  for (const r of records) {
    if (r.ls) set.add(r.ls);
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function filterRecords(
  records = [],
  { years, year, months, fromDate, toDate, liveStoppage, status }
) {
  const yearSet =
    years && years.length > 0
      ? new Set(years)
      : year && year !== 'ALL'
      ? new Set([year])
      : null;
  const monthSet = months && months.length > 0 ? new Set(months) : null;

  return records.filter((r) => {
    if (yearSet && !yearSet.has(r.y)) return false;
    if (monthSet && !monthSet.has(r.m)) return false;
    if (fromDate && (!r.d || r.d < fromDate)) return false;
    if (toDate && (!r.d || r.d > toDate)) return false;
    if (liveStoppage && liveStoppage !== 'ALL' && r.ls.toLowerCase() !== liveStoppage.toLowerCase()) {
      return false;
    }
    if (status && status !== 'ALL' && r.st.toLowerCase() !== status.toLowerCase()) {
      return false;
    }
    return true;
  });
}

// IOP counts leave out tickets whose Ticket Status is Clarified or whose Rootcause Reason has "clarified",
// the same rule as Top 5 IOP on the Dashboard. Used by the IOP page and the PPT.
export function filterIopRecords(records, filter) {
  return filterRecords(records, filter).filter((r) => {
    const ts = (r.ts || '').toLowerCase().trim();
    const leaf = ts.includes(' - ') ? ts.split(' - ').pop().trim() : ts;
    return leaf !== 'clarified' && !(r.rcr || '').toLowerCase().includes('clarified');
  });
}

export function aggregateTopIopCodes(records = []) {
  const defectRecords = records.filter((r) => (r.nat || '').toLowerCase() === 'defect');
  const counts = new Map();

  for (const record of defectRecords) {
    const code = (record.iop || '').trim();
    if (!code) continue;
    counts.set(code, (counts.get(code) || 0) + 1);
  }

  const topIops = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([iopCode, count], index) => ({
      rank: index + 1,
      iopCode,
      count,
      sharePct: defectRecords.length > 0 ? Number(((count / defectRecords.length) * 100).toFixed(1)) : 0,
    }));

  return { totalDefects: defectRecords.length, topIops };
}

function buildMonthlyPivot(records, modules, mapModuleFn) {
  const byMonth = new Map();

  for (const r of records) {
    if (!r.m) continue;
    const mod = mapModuleFn(r.mod);
    if (!mod || !modules.includes(mod)) continue;

    if (!byMonth.has(r.m)) {
      const counts = {};
      modules.forEach((m) => {
        counts[m] = 0;
      });
      byMonth.set(r.m, {
        monthCode: r.m,
        monthName: MONTH_NAME_MAP[r.m] || r.m,
        counts,
        total: 0,
      });
    }
    const row = byMonth.get(r.m);
    row.counts[mod] += 1;
    row.total += 1;
  }

  const monthRows = Array.from(byMonth.values()).sort((a, b) =>
    a.monthCode.localeCompare(b.monthCode)
  );

  const grandCounts = {};
  let grandTotal = 0;
  modules.forEach((mod) => {
    grandCounts[mod] = monthRows.reduce((acc, r) => acc + (r.counts[mod] || 0), 0);
    grandTotal += grandCounts[mod];
  });

  return {
    monthRows,
    grandTotalRow: { label: 'Grand Total', counts: grandCounts, total: grandTotal },
  };
}

export function aggregatePage3FromRecords(filteredRecords) {
  const defectRecords = filteredRecords.filter(
    (r) => r.nat.toLowerCase() === 'defect'
  );

  const summary = buildMonthlyPivot(
    defectRecords,
    PAGE3_MODULES,
    (mod) => FULL_TO_SHORT_MODULE[mod] || (PAGE3_MODULES.includes(mod) ? mod : null)
  );

  const firstRow = summary.monthRows[0] || null;
  const lastRow = summary.monthRows[summary.monthRows.length - 1] || null;
  const diff =
    firstRow && lastRow && summary.monthRows.length >= 2 ? lastRow.total - firstRow.total : 0;
  const pctChange =
    firstRow && firstRow.total > 0 && summary.monthRows.length >= 2
      ? (diff / firstRow.total) * 100
      : null;

  // Release status from all filtered records (matching Points scope)
  let released = 0;
  let readyForRelease = 0;
  let pending = 0;
  const relMap = {};

  for (const r of filteredRecords) {
    const ts = r.ts.toLowerCase();
    const st = r.st.toLowerCase();
    const rs = r.rs || 'Unspecified';
    relMap[rs] = (relMap[rs] || 0) + 1;

    if (ts === 'closed' || st === 'closed' || r.rel) {
      released += 1;
    } else if (
      ts === 'solved' ||
      ts === 'to be verified' ||
      ts.includes('qa verification') ||
      ts === 'internal verification'
    ) {
      readyForRelease += 1;
    } else {
      pending += 1;
    }
  }

  const releaseStatus = {
    total: filteredRecords.length,
    released,
    readyForRelease,
    pending,
    relStatusBreakdown: Object.entries(relMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
  };

  // Temp solution summary from filtered records that exist in Sheet11
  const tempByMonth = new Map();
  for (const r of filteredRecords) {
    if (!r.tempSol) continue;
    const key = `${r.y || '??'}-${r.m || '??'}`;
    const label = `${MONTH_NAME_MAP[r.m] || r.m}${r.y ? ` '${r.y}` : ''}`;
    if (!tempByMonth.has(key)) {
      tempByMonth.set(key, { key, label, pending: 0, given: 0, total: 0 });
    }
    const entry = tempByMonth.get(key);
    if (r.tempSol === 'given') entry.given += 1;
    else entry.pending += 1;
    entry.total += 1;
  }

  const tempRows = Array.from(tempByMonth.values()).sort((a, b) => a.key.localeCompare(b.key));
  const tempTotals = tempRows.reduce(
    (acc, r) => ({
      pending: acc.pending + r.pending,
      given: acc.given + r.given,
      total: acc.total + r.total,
    }),
    { pending: 0, given: 0, total: 0 }
  );

  return {
    summary,
    kpis: {
      totalDefects: summary.grandTotalRow.total,
      firstMonth: firstRow,
      lastMonth: lastRow,
      diff,
      pctChange,
      monthCount: summary.monthRows.length,
    },
    releaseStatus,
    tempSolution: { rows: tempRows, totals: tempTotals },
  };
}

export function aggregatePage4FromRecords(filteredRecords) {
  const summary = buildMonthlyPivot(filteredRecords, PAGE4_MODULES, (mod) =>
    PAGE4_MODULES.includes(mod) ? mod : null
  );

  const firstRow = summary.monthRows[0] || null;
  const lastRow = summary.monthRows[summary.monthRows.length - 1] || null;
  const diff =
    firstRow && lastRow && summary.monthRows.length >= 2 ? lastRow.total - firstRow.total : 0;
  const pctChange =
    firstRow && firstRow.total > 0 && summary.monthRows.length >= 2
      ? (diff / firstRow.total) * 100
      : null;

  return {
    summary,
    kpis: {
      totalRaised: summary.grandTotalRow.total,
      firstMonth: firstRow,
      lastMonth: lastRow,
      diff,
      pctChange,
    },
  };
}

export function filterReleasedRecords(records = [], { years, year, months }) {
  const yearSet =
    years && years.length > 0
      ? new Set(years)
      : year && year !== 'ALL'
      ? new Set([year])
      : null;
  const monthSet = months && months.length > 0 ? new Set(months) : null;

  return records.filter((r) => {
    if ((r.st || '').toLowerCase() !== 'closed') return false;
    if (yearSet && !yearSet.has(r.ry)) return false;
    if (monthSet && !monthSet.has(r.rm)) return false;
    return true;
  });
}

export function getAvailableReleaseYears(records = []) {
  const set = new Set();
  for (const r of records) {
    if ((r.st || '').toLowerCase() === 'closed' && r.ry) {
      set.add(r.ry);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function aggregateReleasedSummaryFromRecords(filteredClosedRecords) {
  const withRelMonth = filteredClosedRecords.map((r) => ({ ...r, m: r.rm }));
  return aggregatePage4FromRecords(withRelMonth);
}
