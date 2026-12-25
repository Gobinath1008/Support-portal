import { Ticket, AgingBucket, OverdueRecord } from '../types/ticket';
import { isOverdueExcludedStatus, isExcludedStatus } from './statusUtils';

export function getTodayMidnight(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

export function getYesterdayMidnight(): Date {
  const today = getTodayMidnight();
  const y = new Date(today);
  y.setDate(today.getDate() - 1);
  return y;
}

export function differenceInDays(d1: Date, d2: Date): number {
  const t1 = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate()).getTime();
  const t2 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate()).getTime();
  return Math.max(0, Math.floor((t1 - t2) / (1000 * 60 * 60 * 24)));
}

export function isTicketPendingSupport(ticket: Ticket): boolean {
  const s = (ticket.status || '').toLowerCase().trim();
  return s !== 'resolved' && s !== 'closed' && s !== 'cancelled' && s !== 'completed';
}

export function isTicketLiveOrActive(ticket: Ticket): boolean {
  const s = (ticket.status || '').toLowerCase().trim();
  if (s === 'resolved' || s === 'closed' || s === 'cancelled' || s === 'completed') {
    return false;
  }
  return true;
}

export function isTicketLiveStoppage(ticket: Ticket): boolean {
  return ticket.isLiveStoppage;
}

export function hasTemporarySolution(ticket: Ticket): boolean {
  const checkVal = (v: unknown): boolean => {
    if (v === null || v === undefined) return false;
    const lower = String(v).toLowerCase().trim();
    // Strictly match: 'yes', 'y', 'true', '1', 'given', 'provided', or starts with 'yes'
    if (['yes', 'y', 'true', '1', 'given', 'provided'].includes(lower)) {
      return true;
    }
    if (lower.startsWith('yes')) {
      return true;
    }
    return false;
  };

  if (ticket.temporarySolution && checkVal(ticket.temporarySolution)) {
    return true;
  }

  if (ticket.rawRow) {
    for (const [key, val] of Object.entries(ticket.rawRow)) {
      if (!val) continue;
      const lowerKey = key.toLowerCase();
      if (
        lowerKey.includes('temp sol') ||
        lowerKey.includes('temp solution') ||
        lowerKey.includes('temporary solution') ||
        lowerKey.includes('workaround')
      ) {
        if (checkVal(val)) {
          return true;
        }
      }
    }
  }

  return false;
}

export function isSameDay(d1: Date | null, d2: Date): boolean {
  if (!d1) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

export interface DashboardKpis {
  totalTickets: number;
  liveActive: number;
  liveStoppage: number;
  tempSolution: number;
  yesterdayTickets: number;
  yesterdayOpen: number;
  yesterdayClosed: number;
  yesterdayDefect: number;
  yesterdayDataUpdate: number;
  overdue: number;
}

// Defect group (same as Daily Basis sheet / Support Review):
// Defect + Logical + Performance + Missed during Test Execution + Due to Impact of Solved Points
const DEFECT_NATURES = new Set([
  'defect',
  'logical',
  'performance',
  'missed during test execution',
  'due to impact of solved points',
]);
export const natureKey = (t: Ticket): string =>
  String(t.nature ?? t.rawRow?.['Nature'] ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
export const isDefectNature = (t: Ticket): boolean => DEFECT_NATURES.has(natureKey(t));

export function computeDashboardKpis(
  tickets: Ticket[],
  overdueRecords: { devOverdue: OverdueRecord[]; qaOverdue: OverdueRecord[] },
  dailyReportTickets?: Ticket[],
  ticketsDetailsAll?: Ticket[]
): DashboardKpis {
  const yesterday = getYesterdayMidnight();

  const totalTickets = tickets.length;
  const liveActive = tickets.filter(isTicketLiveOrActive).length;
  const tdSource =
    ticketsDetailsAll && ticketsDetailsAll.length > 0
      ? ticketsDetailsAll
      : tickets;
  const liveStoppage = tdSource.filter(isTicketLiveStoppage).length;
  const tempSolution = tdSource.filter(t => isTicketLiveStoppage(t) && hasTemporarySolution(t)).length;
  const yesterdaySource = dailyReportTickets && dailyReportTickets.length > 0 ? dailyReportTickets : tickets;
  const yesterdayMatches = yesterdaySource.filter(t => isSameDay(t.raisedDate, yesterday));
  const yesterdayTickets = yesterdayMatches.length;
  const yesterdayClosed = yesterdayMatches.filter(t => {
    const s = (t.status || '').toLowerCase().trim();
    return s === 'closed' || s === 'close';
  }).length;
  const yesterdayOpen = yesterdayTickets - yesterdayClosed;
  const yesterdayDefect = yesterdayMatches.filter(isDefectNature).length;
  const yesterdayDataUpdate = yesterdayMatches.filter(t => natureKey(t) === 'data update').length;

  // Set of unique ticket numbers that are overdue
  const overdueTicketNumbers = new Set<string>();
  overdueRecords.devOverdue.forEach(r => overdueTicketNumbers.add(r.ticket.ticketNo));
  overdueRecords.qaOverdue.forEach(r => overdueTicketNumbers.add(r.ticket.ticketNo));

  return {
    totalTickets,
    liveActive,
    liveStoppage,
    tempSolution,
    yesterdayTickets,
    yesterdayOpen,
    yesterdayClosed,
    yesterdayDefect,
    yesterdayDataUpdate,
    overdue: overdueTicketNumbers.size,
  };
}

export function computeAgingBuckets(
  tickets: Ticket[],
  options?: { onlySupportPending?: boolean; department?: string; ageFrom?: (t: Ticket) => Date | null }
): AgingBucket[] {
  const today = getTodayMidnight();
  const pendingTickets = tickets.filter(t => {
    if (!isTicketPendingSupport(t)) return false;
    if (options?.onlySupportPending) {
      const curDept = (t.assignedDepartment || t.department || '').toLowerCase().trim();
      return curDept === 'support pending' || curDept === 'support';
    }
    if (options?.department) {
      const dept = (t.assignedDepartment || t.department || '').trim() || 'Unassigned';
      return dept.toLowerCase() === options.department.toLowerCase();
    }
    return true;
  });
  const totalPending = pendingTickets.length;

  const candidateBrackets: Array<{
    label: string;
    min: number;
    max: number | null;
  }> = [
    { label: '0–5 Days', min: 0, max: 5 },
    { label: '6–10 Days', min: 6, max: 10 },
    { label: '11–20 Days', min: 11, max: 20 },
    { label: '21–30 Days', min: 21, max: 30 },
    { label: '31–50 Days', min: 31, max: 50 },
    { label: '51–90 Days', min: 51, max: 90 },
    { label: '90+ Days', min: 91, max: null },
  ];

  const tierColors = ['#94A3B8', '#0284C7', '#006B81', '#0F172A'];

  const buildBucket = (
    label: string,
    min: number,
    max: number | null,
    matchedTickets: Array<Ticket & { daysPending: number }>,
    color: string
  ): AgingBucket => {
    const deptCounts: Record<string, number> = {};
    matchedTickets.forEach(t => {
      const dept = t.department || 'General';
      deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    });

    let primaryDept = '—';
    let highestCount = 0;
    Object.entries(deptCounts).forEach(([dept, count]) => {
      if (count > highestCount) {
        highestCount = count;
        primaryDept = count > 1 ? `${dept} (${count})` : dept;
      }
    });

    const sharePercent = totalPending > 0 ? (matchedTickets.length / totalPending) * 100 : 0;

    return {
      label,
      minDays: min,
      maxDays: max,
      count: matchedTickets.length,
      sharePercent: Number(sharePercent.toFixed(1)),
      primaryDepartment: primaryDept,
      color,
      tickets: [...matchedTickets].sort((a, b) => b.daysPending - a.daysPending),
    };
  };

  // Collect non-empty brackets starting from the earliest pending days
  const nonEmptyGroups: Array<{
    label: string;
    min: number;
    max: number | null;
    tickets: Array<Ticket & { daysPending: number }>;
  }> = [];

  candidateBrackets.forEach(def => {
    const matched: Array<Ticket & { daysPending: number }> = [];
    pendingTickets.forEach(t => {
      const fromDate = options?.ageFrom ? options.ageFrom(t) : t.raisedDate;
      const days = fromDate ? differenceInDays(today, fromDate) : 0;
      const inRange = def.max === null ? days >= def.min : days >= def.min && days <= def.max;
      if (inRange) {
        matched.push({ ...t, daysPending: days });
      }
    });
    if (matched.length > 0) {
      nonEmptyGroups.push({
        label: def.label,
        min: def.min,
        max: def.max,
        tickets: matched,
      });
    }
  });

  if (nonEmptyGroups.length === 0) {
    return [];
  }

  // Cap to 4 tabs by merging tail buckets into a "+" bucket if needed
  const finalGroups =
    nonEmptyGroups.length <= 4
      ? nonEmptyGroups
      : [
          ...nonEmptyGroups.slice(0, 3),
          {
            label: `${nonEmptyGroups[3].min}+ Days`,
            min: nonEmptyGroups[3].min,
            max: null,
            tickets: nonEmptyGroups.slice(3).flatMap(g => g.tickets),
          },
        ];

  return finalGroups.map((g, idx) =>
    buildBucket(g.label, g.min, g.max, g.tickets, tierColors[idx % tierColors.length])
  );
}

export interface DepartmentMetric {
  department: string;
  count: number;
  percentage: number;
}

export function computeDepartmentMetrics(tickets: Ticket[]): DepartmentMetric[] {
  const counts: Record<string, number> = {};
  tickets.forEach(t => {
    const dept = (t.assignedDepartment || t.department || '').trim() || 'Unassigned';
    counts[dept] = (counts[dept] || 0) + 1;
  });

  const total = tickets.length;
  return Object.entries(counts)
    .map(([department, count]) => ({
      department,
      count,
      percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeOverdueRecords(tickets: Ticket[]): {
  devOverdue: OverdueRecord[];
  qaOverdue: OverdueRecord[];
  allRecords: OverdueRecord[];
  uniqueOverdueCount: number;
  stats: {
    sourceCount: number;
    statusExcludedCount: number;
    futurePublishDateCount: number;
  };
} {
  const today = getTodayMidnight();
  const devOverdue: OverdueRecord[] = [];
  const qaOverdue: OverdueRecord[] = [];
  const uniqueNumbers = new Set<string>();
  let sourceCount = 0;
  let statusExcludedCount = 0;
  let futurePublishDateCount = 0;

  tickets.forEach(ticket => {
    // 0. Only evaluate tickets present in Tickets Details (when multi-sheet merged)
    if (ticket.fromTicketsDetails === false) {
      return;
    }
    sourceCount++;

    // 1. Exclude ONLY the 5 Overdue-excluded Ticket Statuses
    if (isOverdueExcludedStatus(ticket.ticketStatus || ticket.status)) {
      statusExcludedCount++;
      return;
    }

    // 2. Evaluate Overdue using Publish Date from Tickets Details (up to yesterday: < today, plus blank / #N/A)
    const publishDate = ticket.publishDate;
    const hasValidPublishDate = Boolean(publishDate && !isNaN(publishDate.getTime()) && publishDate.getFullYear() >= 2000);
    const isOverdueOrMissingPublish = !hasValidPublishDate || (publishDate!.getTime() < today.getTime());

    if (!isOverdueOrMissingPublish) {
      futurePublishDateCount++;
      return;
    }

    const days = hasValidPublishDate ? differenceInDays(today, publishDate!) : 0;
    const deptStr = (ticket.assignedDepartment || ticket.department || '').toLowerCase();
    const isQa = deptStr.includes('qa') || deptStr.includes('quality');
    const record: OverdueRecord = {
      ticket,
      milestoneType: isQa ? 'QA' : 'Development',
      originalTargetDate: hasValidPublishDate ? publishDate! : null,
      revisedDate: null,
      applicableDate: hasValidPublishDate ? publishDate! : null,
      isRevised: false,
      daysOverdue: days,
    };
    if (isQa) {
      qaOverdue.push(record);
    } else {
      devOverdue.push(record);
    }
    uniqueNumbers.add(ticket.ticketNo);
  });

  devOverdue.sort((a, b) => b.daysOverdue - a.daysOverdue);
  qaOverdue.sort((a, b) => b.daysOverdue - a.daysOverdue);

  return {
    devOverdue,
    qaOverdue,
    allRecords: [...devOverdue, ...qaOverdue],
    uniqueOverdueCount: uniqueNumbers.size,
    stats: {
      sourceCount,
      statusExcludedCount,
      futurePublishDateCount,
    },
  };
}

export interface DailyReportSummary {
  selectedDate: Date;
  totalRaised: number;
  highPriority: number;
  pending: number;
  resolved: number;
  reopened: number;
  tickets: Ticket[];
}

export function computeDailyReport(tickets: Ticket[], date: Date): DailyReportSummary {
  const matchingTickets = tickets.filter(t => isSameDay(t.raisedDate, date));

  let highPriority = 0;
  let pending = 0;
  let resolved = 0;
  let reopened = 0;

  matchingTickets.forEach(t => {
    const p = (t.priority || '').toLowerCase();
    if (p.includes('high') || p.includes('critical') || p.includes('p1') || p.includes('urgent')) {
      highPriority++;
    }

    const s = (t.status || '').toLowerCase();
    if (s === 'resolved' || s === 'closed' || s === 'completed') {
      resolved++;
    } else {
      pending++;
    }

    const r = (t.reopened || '').toString().toLowerCase();
    if (r === 'yes' || r === 'true' || r === '1' || parseInt(r, 10) > 0) {
      reopened++;
    }
  });

  return {
    selectedDate: date,
    totalRaised: matchingTickets.length,
    highPriority,
    pending,
    resolved,
    reopened,
    tickets: matchingTickets,
  };
}

export interface MonthModuleMatrix {
  modules: string[];
  rows: Array<{
    monthKey: string;
    monthLabel: string;
    counts: Record<string, number>;
    total: number;
    highestCount: number;
    highestModules: string[];
  }>;
  moduleTotals: Record<string, number>;
  grandTotal: number;
}

const MONTH_SHORT_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function computeMonthModuleMatrix(tickets: Ticket[]): MonthModuleMatrix {
  const rowMap = new Map<string, { monthKey: string; monthLabel: string; counts: Record<string, number>; total: number }>();
  const moduleTotals: Record<string, number> = {};
  let grandTotal = 0;

  tickets.filter(isTicketPendingSupport).forEach(t => {
    const mod = (t.module || '').trim() || 'General';
    let monthKey = '9999-99';
    let monthLabel = 'Unknown';

    if (t.raisedDate && !isNaN(t.raisedDate.getTime())) {
      const y = t.raisedDate.getFullYear();
      const m = t.raisedDate.getMonth();
      if (y <= 2025) {
        // Combine all 2025 (and earlier) tickets into the first 2025 row
        monthKey = '2025-00';
        monthLabel = '2025';
      } else {
        monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
        monthLabel = `${MONTH_SHORT_NAMES[m]} ${y}`;
      }
    }

    let row = rowMap.get(monthKey);
    if (!row) {
      row = { monthKey, monthLabel, counts: {}, total: 0 };
      rowMap.set(monthKey, row);
    }

    row.counts[mod] = (row.counts[mod] || 0) + 1;
    row.total += 1;
    moduleTotals[mod] = (moduleTotals[mod] || 0) + 1;
    grandTotal += 1;
  });

  const modules = Object.keys(moduleTotals).sort((a, b) => moduleTotals[b] - moduleTotals[a]);
  const rows = Array.from(rowMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map(row => {
      const highestCount = Math.max(0, ...modules.map(m => row.counts[m] || 0));
      const highestModules = highestCount > 0 ? modules.filter(m => (row.counts[m] || 0) === highestCount) : [];
      return {
        ...row,
        highestCount,
        highestModules,
      };
    });

  return {
    modules,
    rows,
    moduleTotals,
    grandTotal,
  };
}

/** Every ticket of the aging boxes together: opened by a click on the total in the circle. */
export function allAgesBucket(buckets: AgingBucket[]): AgingBucket {
  const tickets = buckets.flatMap(b => b.tickets).sort((a, b) => b.daysPending - a.daysPending);
  const byDept = new Map<string, number>();
  tickets.forEach(t => byDept.set(t.department || 'General', (byDept.get(t.department || 'General') || 0) + 1));
  const [dept, count] = [...byDept].sort((a, b) => b[1] - a[1])[0] ?? ['—', 0];
  return {
    label: 'All Tickets',
    minDays: 0,
    maxDays: null,
    count: tickets.length,
    sharePercent: 100,
    primaryDepartment: count > 1 ? `${dept} (${count})` : dept,
    color: '#006B81',
    tickets,
  };
}
