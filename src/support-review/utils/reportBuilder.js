import {
  PAGE3_MODULES,
  PAGE4_MODULES,
  MONTH_NAME_MAP,
  filterRecords,
  filterReleasedRecords,
  aggregateTopIopCodes,
  aggregatePage3FromRecords,
  aggregateReleasedSummaryFromRecords,
} from './filterAggregator';

export const REPORT_PAGE_ORDER = [
  { key: 'defectSummary', label: 'Month-wise Defect Summary' },
  { key: 'iop', filterKey: 'defectSummary', label: 'IOP (Top 5 Defect IOP Codes)' },
  { key: 'liveStatus', label: 'Live Stoppage Summary' },
  { key: 'releasedSummary', label: 'Released Summary' },
  { key: 'raisedVsReleased', label: 'Raised vs Released' },
  { key: 'monthlyTracker', label: 'Monthly Ticket Tracker' },
];

export function isPageFilterApplied(filterState) {
  if (!filterState) return false;
  return Boolean(
    (filterState.years && filterState.years.length > 0) ||
    (filterState.months && filterState.months.length > 0) ||
    filterState.fromDate ||
    filterState.toDate
  );
}

export function buildOrderedSupportReviewReport(data, filters) {
  const records = data?.records || [];
  const missingPages = [];
  const items = [];

  for (const page of REPORT_PAGE_ORDER) {
    if (!isPageFilterApplied(filters?.[page.filterKey || page.key])) {
      missingPages.push(page.label);
    }
  }

  if (records.length === 0 || missingPages.length > 0) {
    return { items, missingPages };
  }

  // 1. Month-wise Defect Summary
  {
    const { years, months, fromDate, toDate } = filters.defectSummary;
    const filtered = filterRecords(records, { years, months, fromDate, toDate });
    const dynamicData = aggregatePage3FromRecords(filtered);
    const summary = dynamicData?.summary;
    const activeMonths = summary?.monthRows || [];
    const firstMonth = activeMonths[0] || null;
    const lastMonth = activeMonths[activeMonths.length - 1] || null;
    const compareDiff = firstMonth && lastMonth && activeMonths.length >= 2 ? lastMonth.total - firstMonth.total : 0;
    const comparePct =
      firstMonth && firstMonth.total > 0 && activeMonths.length >= 2 ? (compareDiff / firstMonth.total) * 100 : null;
    const changeRow =
      firstMonth && lastMonth && activeMonths.length >= 2
        ? {
            diffs: Object.fromEntries(
              PAGE3_MODULES.map((mod) => [mod, (lastMonth.counts[mod] ?? 0) - (firstMonth.counts[mod] ?? 0)])
            ),
            totalDiff: lastMonth.total - firstMonth.total,
          }
        : null;

    items.push({
      id: 'defectSummary',
      sourceTab: 'Month-wise Defect Summary',
      title: 'Month-wise Defect Summary',
      hasHeatmap: true,
      zeroAsDash: true,
      kpis: [
        ...activeMonths.map((m, idx) => {
          const prev = idx > 0 ? activeMonths[idx - 1] : null;
          let badge = null;
          if (prev && prev.total > 0) {
            const p = Math.round(((m.total - prev.total) / prev.total) * 100);
            badge = `${p > 0 ? '+' : ''}${p}% vs ${prev.monthName.slice(0, 3)}`;
          }
          return {
            label: `${m.monthName.slice(0, 3)} total`,
            value: m.total.toLocaleString(),
            badge,
          };
        }),
        ...(firstMonth && lastMonth && activeMonths.length >= 2
          ? [
              {
                label: `${firstMonth.monthName.slice(0, 3)} to ${lastMonth.monthName.slice(0, 3)}`,
                value: compareDiff > 0 ? `+${compareDiff}` : String(compareDiff),
                badge: comparePct !== null ? `${comparePct > 0 ? '+' : ''}${Math.round(comparePct)}%` : null,
              },
            ]
          : []),
      ],
      table: {
        headers: ['Month', ...PAGE3_MODULES, 'Total'],
        rows: [
          ...activeMonths.map((r) => [r.monthName.slice(0, 3), ...PAGE3_MODULES.map((m) => r.counts[m] ?? 0), r.total]),
          ['Total', ...PAGE3_MODULES.map((m) => summary.grandTotalRow.counts[m] ?? 0), summary.grandTotalRow.total],
          ...(changeRow
            ? [
                [
                  `${lastMonth.monthName.slice(0, 3)} vs ${firstMonth.monthName.slice(0, 3)}`,
                  ...PAGE3_MODULES.map((m) => changeRow.diffs[m]),
                  changeRow.totalDiff,
                ],
              ]
            : []),
        ],
        hasTotalRow: true,
        hasChangeRow: Boolean(changeRow),
      },
    });
  }

  // 2. IOP Top 5
  {
    const { years, months, fromDate, toDate } = filters.defectSummary;
    const filtered = filterRecords(records, { years, months, fromDate, toDate });
    const { totalDefects, topIops } = aggregateTopIopCodes(filtered);
    const top5Total = topIops.reduce((sum, item) => sum + item.count, 0);

    items.push({
      id: 'iop',
      sourceTab: 'IOP',
      title: 'IOP (Top 5 Defect IOP Codes)',
      kpis: [
        { label: 'Total Defects', value: totalDefects.toLocaleString() },
        {
          label: 'Top #1 IOP Code',
          value: topIops[0] ? topIops[0].count.toLocaleString() : '0',
          badge: topIops[0]?.iopCode || 'No IOP Code',
        },
        { label: 'Top 5 Combined', value: top5Total.toLocaleString() },
      ],
      table: {
        headers: ['Rank', 'IOP Code', 'Defect Count', 'Share of Defects'],
        rows: [
          ...topIops.map((item) => [
            `#${item.rank}`,
            item.iopCode,
            item.count,
            `${item.sharePct}%`,
          ]),
          ['', 'Top 5 Total', top5Total, `${totalDefects > 0 ? ((top5Total / totalDefects) * 100).toFixed(1) : '0.0'}%`],
        ],
        hasTotalRow: true,
      },
    });
  }

  // 3. Live Status
  {
    const { years, months, fromDate, toDate } = filters.liveStatus;
    const liveStoppageRecords = records.filter((r) => r.ls.toLowerCase() === 'yes');
    const filtered = filterRecords(liveStoppageRecords, { years, months, fromDate, toDate });
    let closedCount = 0;
    let readyForRelease = 0;
    const tempByMonth = new Map();

    for (const r of filtered) {
      if (r.st.toLowerCase() === 'closed') closedCount += 1;
      const tsLower = r.ts.toLowerCase();
      const actLower = (r.act || '').toLowerCase();
      if (tsLower === 'solved' && (actLower === 'support' || actLower === 'qa' || actLower === 'quality assurance')) {
        readyForRelease += 1;
      }
      const monthKey = r.m || '??';
      const monthName = MONTH_NAME_MAP[monthKey] || monthKey;
      if (!tempByMonth.has(monthKey)) {
        tempByMonth.set(monthKey, { monthCode: monthKey, monthName, pending: 0, given: 0, total: 0 });
      }
      const entry = tempByMonth.get(monthKey);
      if ((r.tempSolutionCol || '').toLowerCase() === 'yes') entry.given += 1;
      else entry.pending += 1;
      entry.total += 1;
    }

    const tempRows = Array.from(tempByMonth.values()).sort((a, b) => a.monthCode.localeCompare(b.monthCode));
    const tempTotals = tempRows.reduce(
      (acc, row) => ({
        pending: acc.pending + row.pending,
        given: acc.given + row.given,
        total: acc.total + row.total,
      }),
      { pending: 0, given: 0, total: 0 }
    );
    const total = filtered.length;

    items.push({
      id: 'liveStatus',
      sourceTab: 'Live Status',
      title: 'Live Stoppage Summary',
      kpis: [
        { label: 'Total', value: total.toLocaleString() },
        {
          label: 'Released',
          value: closedCount.toLocaleString(),
          badge: total > 0 ? `${Math.round((closedCount / total) * 100)}%` : '0%',
          dotColor: '#1B4326',
        },
        {
          label: 'Ready for release',
          value: readyForRelease.toLocaleString(),
          badge: total > 0 ? `${Math.round((readyForRelease / total) * 100)}%` : '0%',
          dotColor: '#2E7D4F',
        },
      ],
      subTableTitle: 'Temporary Solution Summary',
      table: {
        headers: ['Raised month', 'Pending for Temp Sol', 'Temp Sol Given', 'Grand total'],
        rows: [
          ...tempRows.map((r) => [r.monthName.slice(0, 3), r.pending, r.given, r.total]),
          ['Grand total', tempTotals.pending, tempTotals.given, tempTotals.total],
        ],
        hasTotalRow: true,
        highlightTotalCol: true,
      },
    });
  }

  // 4. Released Summary
  {
    const { years, months } = filters.releasedSummary;
    const closedRecords = records.filter((r) => (r.st || '').toLowerCase() === 'closed');
    const filtered = filterReleasedRecords(closedRecords, { years, months });
    const dynamicData = aggregateReleasedSummaryFromRecords(filtered);
    const summary = dynamicData?.summary;
    const activeMonths = summary?.monthRows || [];
    const firstMonth = activeMonths[0] || null;
    const lastMonth = activeMonths[activeMonths.length - 1] || null;
    const compareDiff = firstMonth && lastMonth && activeMonths.length >= 2 ? lastMonth.total - firstMonth.total : 0;
    const comparePct =
      firstMonth && firstMonth.total > 0 && activeMonths.length >= 2 ? (compareDiff / firstMonth.total) * 100 : null;

    items.push({
      id: 'releasedSummary',
      sourceTab: 'Released Summary',
      title: 'Released Summary',
      hasHeatmap: true,
      zeroAsDash: true,
      kpis: [
        ...activeMonths.map((m) => ({
          label: `${m.monthName.slice(0, 3)} Released`,
          value: m.total.toLocaleString(),
        })),
        ...(firstMonth && lastMonth && activeMonths.length >= 2
          ? [
              {
                label: `${firstMonth.monthName.slice(0, 3)} to ${lastMonth.monthName.slice(0, 3)}`,
                value: compareDiff > 0 ? `+${compareDiff}` : String(compareDiff),
                badge: comparePct !== null ? `${comparePct > 0 ? '+' : ''}${Math.round(comparePct)}%` : null,
              },
            ]
          : []),
      ],
      table: {
        headers: ['Month', ...PAGE4_MODULES, 'Grand Total'],
        rows: [
          ...activeMonths.map((r) => [r.monthName.slice(0, 3), ...PAGE4_MODULES.map((m) => r.counts[m] ?? 0), r.total]),
          ['Grand Total', ...PAGE4_MODULES.map((m) => summary.grandTotalRow.counts[m] ?? 0), summary.grandTotalRow.total],
        ],
        hasTotalRow: true,
        highlightTotalCol: true,
      },
    });
  }

  // 5. Raised vs Released
  {
    const { years, months } = filters.raisedVsReleased;
    const raisedRecords = filterRecords(records, { years, months });
    const releasedRecords = filterReleasedRecords(records, { years, months });
    const byMonth = new Map();

    for (const r of raisedRecords) {
      const mCode = r.m || '??';
      if (!byMonth.has(mCode)) {
        byMonth.set(mCode, { monthCode: mCode, monthName: MONTH_NAME_MAP[mCode] || mCode, raised: 0, released: 0 });
      }
      byMonth.get(mCode).raised += 1;
    }
    for (const r of releasedRecords) {
      const mCode = r.rm || '??';
      if (!byMonth.has(mCode)) {
        byMonth.set(mCode, { monthCode: mCode, monthName: MONTH_NAME_MAP[mCode] || mCode, raised: 0, released: 0 });
      }
      byMonth.get(mCode).released += 1;
    }

    const monthRows = Array.from(byMonth.values())
      .sort((a, b) => a.monthCode.localeCompare(b.monthCode))
      .map((row) => ({ ...row, rate: row.raised > 0 ? (row.released / row.raised) * 100 : 0 }));
    const totalRaised = raisedRecords.length;
    const totalReleased = releasedRecords.length;
    const totalRate = totalRaised > 0 ? (totalReleased / totalRaised) * 100 : 0;

    items.push({
      id: 'raisedVsReleased',
      sourceTab: 'Raised vs Released',
      title: 'Raised vs Released',
      table: {
        headers: ['Month', 'Raised', 'Released', 'Release %'],
        rows: [
          ...monthRows.map((r) => [r.monthName.slice(0, 3), r.raised, r.released, `${r.rate.toFixed(1)}%`]),
          ['Grand Total', totalRaised, totalReleased, `${totalRate.toFixed(1)}%`],
        ],
        hasTotalRow: true,
      },
      chart: {
        labels: monthRows.map((r) => r.monthName.slice(0, 3)),
        series: [
          { name: 'Raised', values: monthRows.map((r) => r.raised) },
          { name: 'Released', values: monthRows.map((r) => r.released) },
        ],
      },
    });
  }

  // 6. Monthly Ticket Tracker
  {
    const { years, months } = filters.monthlyTracker;
    const raisedRecords = filterRecords(records, { years, months });
    const byMonth = new Map();
    let totalRaised = 0;
    let totalClosed = 0;

    for (const r of raisedRecords) {
      const mCode = r.m || '??';
      if (!byMonth.has(mCode)) {
        byMonth.set(mCode, { monthCode: mCode, monthName: MONTH_NAME_MAP[mCode] || mCode, raised: 0, closed: 0 });
      }
      const entry = byMonth.get(mCode);
      entry.raised += 1;
      totalRaised += 1;
      if ((r.st || '').toLowerCase() === 'closed' && r.ry === r.y && r.rm === r.m) {
        entry.closed += 1;
        totalClosed += 1;
      }
    }

    const monthRows = Array.from(byMonth.values())
      .sort((a, b) => a.monthCode.localeCompare(b.monthCode))
      .map((row) => ({
        ...row,
        open: row.raised - row.closed,
        rate: row.raised > 0 ? (row.closed / row.raised) * 100 : 0,
      }));
    const totalOpen = totalRaised - totalClosed;
    const totalRate = totalRaised > 0 ? (totalClosed / totalRaised) * 100 : 0;

    items.push({
      id: 'monthlyTracker',
      sourceTab: 'Monthly Ticket Tracker',
      title: 'Monthly Ticket Tracker',
      table: {
        headers: ['Month', 'Raised', 'Closed (of Raised)', 'Open', 'Closure %'],
        rows: [
          ...monthRows.map((r) => [r.monthName.slice(0, 3), r.raised, r.closed, r.open, `${r.rate.toFixed(1)}%`]),
          ['Grand Total', totalRaised, totalClosed, totalOpen, `${totalRate.toFixed(1)}%`],
        ],
        hasTotalRow: true,
      },
      chart: {
        labels: monthRows.map((r) => r.monthName.slice(0, 3)),
        series: [
          { name: 'Raised', values: monthRows.map((r) => r.raised) },
          { name: 'Closed', values: monthRows.map((r) => r.closed) },
          { name: 'Open', values: monthRows.map((r) => r.open) },
        ],
      },
    });
  }

  return { items, missingPages };
}
