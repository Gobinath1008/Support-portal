import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ticket,
  Wrench,
  CalendarDays,
  ArrowRight,
  AlertOctagon,
  Upload,
  Download,
  History,
  LogIn,
  LogOut,
  FolderOpen,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { useTickets, INITIAL_FILTERS } from '../context/TicketContext';
import type { AgingBucket, Ticket as TicketT } from '../types/ticket';
import { getYesterdayMidnight, isDefectNature, isSameDay } from '../utils/ticketMetrics';
import { NatureChips } from '../components/NatureChips';
import { KpiCard } from '../components/KpiCard';
import { FILTER_CONTROL } from '../components/FilterControls';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';
import { DepartmentBarChart } from '../components/charts/DepartmentBarChart';
import { downloadSampleExcel } from '../utils/sampleDataGenerator';
import { allAgesBucket, computeMonthModuleMatrix, computeAgingBuckets, pendingDays, departmentOf, isSolvedDepartment } from '../utils/ticketMetrics';

/** Aging department chosen last: kept when a ticket list is opened and closed again */
let lastAgingDept = 'Support Pending';

export const DashboardPage: React.FC = () => {
  const {
    tickets,
    allSupportTickets,
    ticketsDetailsAll,
    dashboardKpis,
    departmentMetrics,
    setSelectedAgingBucket,
    setActivePage,
    setFilters,
    setIsUploadModalOpen,
  } = useTickets();

  const IOP_FILTERS_KEY = 'it_portal_iop_filters_v1';
  const [iopSelectedYears, setIopSelectedYears] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(IOP_FILTERS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed?.years) ? parsed.years : [];
    } catch {
      return [];
    }
  });
  const [iopSelectedMonths, setIopSelectedMonths] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(IOP_FILTERS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed?.months) ? parsed.months : [];
    } catch {
      return [];
    }
  });
  const [iopDropdownOpen, setIopDropdownOpen] = useState<'year' | 'month' | null>(null);
  const iopFilterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        IOP_FILTERS_KEY,
        JSON.stringify({ years: iopSelectedYears, months: iopSelectedMonths })
      );
    } catch {
      // ignore storage errors
    }
  }, [iopSelectedYears, iopSelectedMonths]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (iopFilterRef.current && !iopFilterRef.current.contains(e.target as Node)) {
        setIopDropdownOpen(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const iopYears = useMemo(() => {
    const set = new Set<string>();
    allSupportTickets.forEach(t => {
      if (t.raisedDate && !isNaN(t.raisedDate.getTime())) {
        set.add(String(t.raisedDate.getFullYear()));
      }
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allSupportTickets]);

  const top5IopMetrics = useMemo(() => {
    const counts = new Map<string, number>();

    allSupportTickets.forEach(t => {
      if (!isDefectNature(t)) return;

      const ts = String(t.ticketStatus ?? t.status ?? '').toLowerCase().trim();
      const leaf = ts.includes(' - ') ? ts.split(' - ').pop()!.trim() : ts;
      if (ts === 'clarified' || leaf === 'clarified') return;

      // Skip when Support Analysis 'Rootcause Reason' contains "clarified" (e.g. "Clarified By Support Team")
      const rcr = String(t.rootcauseReason ?? t.rawRow?.['Rootcause Reason'] ?? '').toLowerCase();
      if (rcr.includes('clarified')) return;

      if (iopSelectedYears.length > 0) {
        if (!t.raisedDate || !iopSelectedYears.includes(String(t.raisedDate.getFullYear()))) return;
      }
      if (iopSelectedMonths.length > 0) {
        if (!t.raisedDate || !iopSelectedMonths.includes(String(t.raisedDate.getMonth() + 1).padStart(2, '0'))) return;
      }

      const code = String(t.iopCode ?? t.rawRow?.['IOP Code'] ?? t.rawRow?.['IOP'] ?? '').trim();
      if (!code) return;
      counts.set(code, (counts.get(code) || 0) + 1);
    });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([iopCode, count], idx) => ({ rank: idx + 1, iopCode, count }));
  }, [allSupportTickets, iopSelectedYears, iopSelectedMonths]);

  const monthModuleMatrix = useMemo(() => computeMonthModuleMatrix(tickets), [tickets]);

  // Action Pending - Aging: the pending departments of Department-wise Tickets, same order and counts (Support / QA Solved are not pending)
  const [agingDept, setAgingDept] = useState<string>(lastAgingDept);
  const chooseAgingDept = (dept: string) => { lastAgingDept = dept; setAgingDept(dept); };
  const agingDepts = useMemo(() => {
    const list = departmentMetrics.filter(d => !isSolvedDepartment(d.department)).map(d => ({ name: d.department, count: d.count }));
    // the chosen one stays in the list when the new sheet has no ticket for it
    return agingDept === 'ALL' || list.some(d => d.name === agingDept) ? list : [...list, { name: agingDept, count: 0 }];
  }, [departmentMetrics, agingDept]);
  const selectedAgingBuckets = useMemo(() => {
    if (agingDept === 'ALL') return computeAgingBuckets(tickets.filter(t => !isSolvedDepartment(departmentOf(t))), { ageDays: pendingDays });
    return computeAgingBuckets(tickets, { department: agingDept, ageDays: pendingDays });
  }, [agingDept, tickets]);

  // Total Tickets card: solved by QA / Support (as in Department-wise Tickets) and the rest, still pending
  const solvedSplit = useMemo(() => {
    const deptOf = (t: TicketT) => (t.assignedDepartment || t.department || '').trim();
    const solved = ['Support Solved', 'QA Solved'].map(dept => ({
      dept,
      count: tickets.filter(t => deptOf(t) === dept).length,
    }));
    return { solved, pending: tickets.filter(t => !solved.some(s => s.dept === deptOf(t))) };
  }, [tickets]);

  // Raised yesterday and a live stoppage: Priority Type in Tickets Details (as the card) or the Live Stoppage column in Support Analysis
  const yesterdayStoppage = useMemo(() => {
    const day = getYesterdayMidnight();
    const keyOf = (t: TicketT) => (t.ticketNo || '').trim().toLowerCase();
    const inDetails = new Set(ticketsDetailsAll.filter(t => t.isLiveStoppage).map(keyOf));
    const source = allSupportTickets.length > 0 ? allSupportTickets : tickets;
    return {
      label: day.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      list: source
        .filter(t => isSameDay(t.raisedDate, day) && (t.isLiveStoppage || inDetails.has(keyOf(t))))
        .map(t => ({ ...t, isLiveStoppage: true })),
    };
  }, [allSupportTickets, ticketsDetailsAll, tickets]);

  // Previous week: from (today - 7 days) up to today
  const previousWeek = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = new Date(today);
    from.setDate(today.getDate() - 7);
    const fromMs = from.getTime();
    const toMs = today.getTime() + 86400000 - 1;
    const ymd = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const fromYmd = ymd(from);
    const toYmd = ymd(today);
    const source = allSupportTickets && allSupportTickets.length > 0 ? allSupportTickets : tickets;

    const inMap = new Map<string, TicketT>();
    const outMap = new Map<string, TicketT>();
    source.forEach(t => {
      const key = (t.ticketNo || '').trim().toLowerCase();
      if (!key) return;
      if (t.raisedDate) {
        const ms = t.raisedDate.getTime();
        if (ms >= fromMs && ms <= toMs) inMap.set(key, t);
      }
      // Tickets Out = released this week (Support Analysis 'Released Date'), regardless of raised date
      if (t.releasedDateYMD && t.releasedDateYMD >= fromYmd && t.releasedDateYMD <= toYmd) outMap.set(key, t);
    });
    const isClosedT = (t: TicketT) => ['closed', 'close'].includes((t.status || '').toLowerCase().trim());
    const inList = Array.from(inMap.values());
    const closedList = inList.filter(isClosedT);
    const openList = inList.filter(t => !isClosedT(t));
    const received = inList.length;
    const natureOf = (t: TicketT) =>
      String(t.nature ?? t.rawRow?.['Nature'] ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
    const defectList = inList.filter(isDefectNature);
    const dataUpdateList = inList.filter(t => natureOf(t) === 'data update');
    const closed = closedList.length;
    const fmt = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    return {
      received,
      closedOut: outMap.size,
      open: received - closed,
      closed,
      label: `${fmt(from)} – ${fmt(today)}`,
      fromYmd,
      toYmd,
      defect: defectList.length,
      dataUpdate: dataUpdateList.length,
      others: received - defectList.length - dataUpdateList.length,
      lists: { defect: defectList, dataUpdate: dataUpdateList, in: inList, out: Array.from(outMap.values()), open: openList, closed: closedList },
    };
  }, [allSupportTickets, tickets]);

  /** Opens the ticket list page (clients on the left, tickets on the right) for these tickets. */
  const openTicketList = (label: string, titleOverride: string, list: TicketT[], extra: Partial<AgingBucket> = {}) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const withDays = list.map(t => ({
      ...t,
      daysPending: t.raisedDate ? Math.max(0, Math.floor((today.getTime() - t.raisedDate.getTime()) / 86400000)) : 0,
    }));
    const deptCounts: Record<string, number> = {};
    withDays.forEach(t => {
      const d = t.assignedDepartment || t.department || 'General';
      deptCounts[d] = (deptCounts[d] || 0) + 1;
    });
    const primary = Object.entries(deptCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    setSelectedAgingBucket({
      label,
      minDays: 0,
      maxDays: 7,
      count: withDays.length,
      sharePercent: 100,
      primaryDepartment: primary,
      color: '#006B81',
      tickets: withDays,
      titleOverride,
      ...extra,
    });
  };

  const openPrevWeekList = (title: string, list: TicketT[], dateWise = false) =>
    openTicketList(
      title,
      `Previous Week (${previousWeek.label}) – ${title}`,
      list,
      dateWise ? { dateWise: { from: previousWeek.fromYmd, to: previousWeek.toYmd } } : {}
    );

  if (tickets.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 sm:p-12 max-w-xl mx-auto mt-10 text-center">
        <div className="w-11 h-11 rounded-lg bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto">
          <Upload className="w-5 h-5" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">
          Upload Dashboard Sheet
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Add the Dashboard Sheet to view tickets, aging, and target dates.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={() => setIsUploadModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#006B81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#005567] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Dashboard Sheet
          </button>
          <button
            onClick={() => downloadSampleExcel('A')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Sample File
          </button>
        </div>
      </div>
    );
  }

  const supportAgingTotal = selectedAgingBuckets.reduce((acc, b) => acc + b.count, 0);
  const openAging = (bucket: AgingBucket) =>
    setSelectedAgingBucket({
      ...bucket,
      showPath: true,
      scopeLabel: agingDept === 'ALL' ? 'All Departments' : agingDept,
    });

  return (
    <div className="space-y-4">
      {/* 1. Top Row: 4 KPI Cards (Black, White & Tactive Blue) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          title="Total Tickets"
          value={dashboardKpis.totalTickets}
          icon={Ticket}
          onClick={() => {
            setFilters({ ...INITIAL_FILTERS, status: 'Open', totalTicketsDrilldown: 'Yes', drilldownTitle: 'Total Tickets' } as typeof INITIAL_FILTERS);
            setActivePage('all-tickets');
          }}
          rightContent={
            // three lines beside the total; the negative margin keeps the card as high as the others
            <div className="-mt-2.5 text-[11px] leading-4 font-semibold tabular-nums whitespace-nowrap text-slate-600">
              {[
                ...solvedSplit.solved.map(({ dept, count }) => ({
                  label: dept,
                  count,
                  dot: dept === 'QA Solved' ? 'bg-[#006B81]' : 'bg-emerald-500',
                  title: `Click to see only: ${dept}`,
                  open: () => {
                    setFilters({ ...INITIAL_FILTERS, status: 'Open', assignedDepartment: dept });
                    setActivePage('all-tickets');
                  },
                })),
                {
                  label: 'Pending',
                  count: solvedSplit.pending.length,
                  dot: 'bg-amber-500',
                  title: 'Total Tickets without Support Solved and QA Solved: click to see clients and tickets',
                  open: () =>
                    openTicketList('Pending', 'Total Tickets – Pending (without Support Solved, QA Solved)', solvedSplit.pending),
                },
              ].map(line => (
                <button
                  key={line.label}
                  type="button"
                  title={line.title}
                  onClick={e => {
                    e.stopPropagation(); // the card itself opens all open tickets
                    line.open();
                  }}
                  className="w-full flex items-center gap-1.5 px-1 rounded cursor-pointer hover:bg-[#E6F3F6] hover:text-[#006B81]"
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${line.dot}`} />
                  {line.label}
                  <span className="ml-auto pl-3 font-bold text-slate-900">{line.count}</span>
                </button>
              ))}
            </div>
          }
        />

        <KpiCard
          title="Live Stoppage"
          value={dashboardKpis.liveStoppage}
          icon={AlertOctagon}
          onClick={() => {
            setFilters({ ...INITIAL_FILTERS, status: 'ALL', liveStoppage: 'Yes', drilldownTitle: 'Live Stoppage' } as typeof INITIAL_FILTERS);
            setActivePage('all-tickets');
          }}
          rightContent={
            <button
              type="button"
              disabled={yesterdayStoppage.list.length === 0}
              title={`Live stoppage tickets raised yesterday (${yesterdayStoppage.label}): click to see clients and tickets`}
              onClick={e => {
                e.stopPropagation(); // the card itself opens all live stoppages
                openTicketList('Live Stoppage Received', `Yesterday (${yesterdayStoppage.label}) – Live Stoppage Received`, yesterdayStoppage.list);
              }}
              className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-xs font-semibold tabular-nums whitespace-nowrap enabled:cursor-pointer enabled:hover:ring-1 enabled:hover:ring-rose-300"
            >
              Yesterday: {yesterdayStoppage.list.length}
            </button>
          }
        />

        <KpiCard
          title="Temp Sol Given"
          value={dashboardKpis.tempSolution}
          icon={Wrench}
          onClick={() => {
            setFilters({ ...INITIAL_FILTERS, status: 'ALL', temporarySolution: 'Yes', drilldownTitle: 'Temp Sol Given' } as typeof INITIAL_FILTERS);
            setActivePage('all-tickets');
          }}
        />

        <KpiCard
          title="Yesterday Tickets"
          value={dashboardKpis.yesterdayTickets}
          icon={CalendarDays}
          onClick={() => setActivePage('daily-reports')}
          topContent={<NatureChips defect={dashboardKpis.yesterdayDefect} dataUpdate={dashboardKpis.yesterdayDataUpdate} />}
          rightContent={
            <div className="flex items-center gap-2.5 text-[11px] font-semibold tabular-nums text-slate-600">
              <span title="Open" className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Open <span className="font-bold text-slate-900">{dashboardKpis.yesterdayOpen}</span>
              </span>
              <span title="Closed" className="inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Closed <span className="font-bold text-slate-900">{dashboardKpis.yesterdayClosed}</span>
              </span>
            </div>
          }
        />

      </div>

      {/* Previous Week Tickets (today - 7 days): section header + KPI cards styled like the top row */}
      <div className="flex items-center gap-3 pt-1">
        <div className="flex items-center gap-2 shrink-0">
          <History className="w-4 h-4 text-[#006B81]" />
          <h3 className="text-base font-bold text-slate-900">Previous Week Tickets</h3>
          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-500 tabular-nums">
            {previousWeek.label}
          </span>
        </div>
        <div className="flex-1 h-px bg-slate-200" />
        <button
          type="button"
          onClick={() => setActivePage('daily-reports')}
          className="shrink-0 text-xs font-semibold text-[#006B81] hover:underline flex items-center gap-1 cursor-pointer"
        >
          View <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          className="sm:col-span-2"
          title="Tickets In (Raised)"
          value={previousWeek.received}
          icon={LogIn}
          onClick={() => openPrevWeekList('Tickets In (Raised)', previousWeek.lists.in, true)}
          rightContent={
            <NatureChips
              defect={previousWeek.defect}
              dataUpdate={previousWeek.dataUpdate}
              others={previousWeek.others}
              onPick={n =>
                n === 'defect'
                  ? openPrevWeekList('Tickets In – Defect', previousWeek.lists.defect)
                  : openPrevWeekList('Tickets In – Data Update', previousWeek.lists.dataUpdate)
              }
            />
          }
        />
        <KpiCard
          title="Tickets Out (Released)"
          value={previousWeek.closedOut}
          icon={LogOut}
          onClick={() => openPrevWeekList('Tickets Out (Released)', previousWeek.lists.out)}
        />
        <KpiCard
          title="Open (of Raised)"
          value={previousWeek.open}
          icon={FolderOpen}
          onClick={() => openPrevWeekList('Open (of Raised)', previousWeek.lists.open)}
        />
        <KpiCard
          title="Closed (of Raised)"
          value={previousWeek.closed}
          icon={CheckCircle2}
          onClick={() => openPrevWeekList('Closed (of Raised)', previousWeek.lists.closed)}
        />
      </div>

      {/* 2. Main Analytics: Department Breakdown & Action Pending Aging */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left Card: Department-wise Tickets */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-start">
          <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">
              Department-wise Tickets
            </h2>
            <button
              onClick={() => {
                setFilters({ ...INITIAL_FILTERS, status: 'Open', drilldownTitle: 'Department-wise Tickets' } as typeof INITIAL_FILTERS);
                setActivePage('all-tickets');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#006B81] hover:text-[#005567] transition-colors cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <DepartmentBarChart
            metrics={departmentMetrics}
            onDepartmentClick={dept => {
              setFilters({
                ...INITIAL_FILTERS,
                status: 'Open',
                assignedDepartment: dept,
              });
              setActivePage('all-tickets');
            }}
          />
        </div>

        {/* Right Column: Top 5 IOP (above) + Compact Action Pending Aging (below) */}
        <div className="flex flex-col gap-3">
          {/* Compact Top 5 IOP Card (from Support Analysis) */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100 flex-wrap">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                  Top 5 IOP (Support Analysis)
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
                  Total: {top5IopMetrics.reduce((sum, i) => sum + i.count, 0)}
                </span>
              </div>
              <div ref={iopFilterRef} className="flex items-center gap-1.5 relative">
                {/* Multi-select Year */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIopDropdownOpen(prev => (prev === 'year' ? null : 'year'))}
                    className={`${FILTER_CONTROL} max-w-[190px] flex items-center gap-2`}
                  >
                    <span className="truncate">{iopSelectedYears.length === 0 ? 'All Years' : iopSelectedYears.join(', ')}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${iopDropdownOpen === 'year' ? 'rotate-180' : ''}`} />
                  </button>
                  {iopDropdownOpen === 'year' && (
                    <div className="absolute right-0 mt-1.5 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-30 p-3 space-y-2">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-xs font-bold text-slate-700">
                        <span>Select Years</span>
                        {iopSelectedYears.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setIopSelectedYears([])}
                            className="text-[#006B81] hover:underline cursor-pointer normal-case"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto">
                        {iopYears.map(y => {
                          const active = iopSelectedYears.includes(y);
                          return (
                            <button
                              type="button"
                              key={y}
                              onClick={() =>
                                setIopSelectedYears(prev =>
                                  active ? prev.filter(v => v !== y) : [...prev, y]
                                )
                              }
                              className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#006B81] text-white border-[#006B81] shadow-2xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#006B81]/50 hover:bg-[#E6F3F6]/40'
                              }`}
                            >
                              {y}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Multi-select Month */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIopDropdownOpen(prev => (prev === 'month' ? null : 'month'))}
                    className={`${FILTER_CONTROL} max-w-[190px] flex items-center gap-2`}
                  >
                    <span className="truncate">{iopSelectedMonths.length === 0
                      ? 'All Months'
                      : iopSelectedMonths
                          .map(
                            c =>
                              ({
                                '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr',
                                '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Aug',
                                '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
                              }[c] || c)
                          )
                          .join(', ')}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${iopDropdownOpen === 'month' ? 'rotate-180' : ''}`} />
                  </button>
                  {iopDropdownOpen === 'month' && (
                    <div className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg z-30 p-3 space-y-2">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 text-xs font-bold text-slate-700">
                        <span>Select Months</span>
                        {iopSelectedMonths.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setIopSelectedMonths([])}
                            className="text-[#006B81] hover:underline cursor-pointer normal-case"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          ['01', 'Jan'], ['02', 'Feb'], ['03', 'Mar'], ['04', 'Apr'],
                          ['05', 'May'], ['06', 'Jun'], ['07', 'Jul'], ['08', 'Aug'],
                          ['09', 'Sep'], ['10', 'Oct'], ['11', 'Nov'], ['12', 'Dec'],
                        ].map(([code, label]) => {
                          const active = iopSelectedMonths.includes(code);
                          return (
                            <button
                              type="button"
                              key={code}
                              onClick={() =>
                                setIopSelectedMonths(prev =>
                                  active ? prev.filter(v => v !== code) : [...prev, code]
                                )
                              }
                              className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#006B81] text-white border-[#006B81] shadow-2xs'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#006B81]/50 hover:bg-[#E6F3F6]/40'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {top5IopMetrics.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                No matching IOP Code data (re-upload Excel if needed).
              </p>
            ) : (
              <div className="space-y-1.5">
                {top5IopMetrics.map(item => (
                  <div
                    key={item.iopCode}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50/70 border border-slate-100 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded text-xs font-bold flex items-center justify-center shrink-0 ${
                          item.rank === 1 ? 'bg-[#006B81] text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {item.rank}
                      </span>
                      <span className="font-medium text-slate-800 truncate" title={item.iopCode}>
                        {item.iopCode}
                      </span>
                    </div>
                    <span className="font-bold text-[#006B81] tabular-nums shrink-0">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Compact Action Pending - Aging: the pending departments of Department-wise Tickets */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-base font-bold text-slate-900 whitespace-nowrap">Action Pending - Aging</h2>
                <select
                  value={agingDept}
                  onChange={e => chooseAgingDept(e.target.value)}
                  className={`${FILTER_CONTROL} max-w-[190px] truncate`}
                  title="Select department"
                >
                  <option value="ALL">All Departments ({agingDepts.reduce((n, d) => n + d.count, 0)})</option>
                  {agingDepts.map(d => (
                    <option key={d.name} value={d.name}>
                      {d.name} ({d.count})
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
                {supportAgingTotal} Pending
              </span>
            </div>

            <SupportAgingBarChart
              buckets={selectedAgingBuckets}
              onBucketClick={openAging}
              onCenterClick={() => supportAgingTotal > 0 && openAging(allAgesBucket(selectedAgingBuckets))}
            />
          </div>
        </div>
      </div>

      {/* 4. Month-wise Pending Tickets by Module (Month + Year concatenated) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Month-wise Pending Tickets (Module Breakdown)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Pending tickets grouped by Month &amp; Year across all Modules
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
            {monthModuleMatrix.grandTotal.toLocaleString()} Pending
          </span>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
            <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
              <tr>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[120px]">
                  Month - Year
                </th>
                {monthModuleMatrix.modules.map(mod => (
                  <th
                    key={mod}
                    className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap"
                  >
                    {mod}
                  </th>
                ))}
                <th className="py-1.5 px-3 whitespace-nowrap bg-slate-900 text-white sticky right-0 z-30 min-w-[80px]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {monthModuleMatrix.rows.map(row => (
                <tr key={row.monthKey} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                  <td className="py-1 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                    {row.monthLabel}
                  </td>
                  {monthModuleMatrix.modules.map(mod => {
                    const count = row.counts[mod] || 0;
                    return (
                      <td
                        key={mod}
                        className={`py-1 px-3 border-r border-slate-200 tabular-nums whitespace-nowrap ${
                          count > 0 ? 'font-semibold text-[#006B81]' : 'text-slate-300'
                        }`}
                      >
                        {count > 0 ? count : '—'}
                      </td>
                    );
                  })}
                  <td className="py-1 px-3 font-bold text-slate-900 bg-white border-l border-slate-200 tabular-nums sticky right-0 z-10">
                    {row.total}
                  </td>
                </tr>
              ))}
              {monthModuleMatrix.rows.length > 0 && (
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 sticky bottom-0 z-20">
                  <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap sticky left-0 z-30 bg-slate-100">
                    Total
                  </td>
                  {monthModuleMatrix.modules.map(mod => (
                    <td
                      key={mod}
                      className="py-1 px-3 border-r border-slate-200 tabular-nums whitespace-nowrap"
                    >
                      {monthModuleMatrix.moduleTotals[mod] || 0}
                    </td>
                  ))}
                  <td className="py-1 px-3 bg-slate-900 text-white tabular-nums sticky right-0 z-30">
                    {monthModuleMatrix.grandTotal}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Month-wise Highest Pending Tickets with Module (Highlighted & Sorted Descending by Count) */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Month-wise Highest Pending (Module &amp; Month)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sorted by total pending count (descending) with highest pending module highlighted per period
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums">
            {monthModuleMatrix.grandTotal.toLocaleString()} Pending
          </span>
        </div>

        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
            <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
              <tr>
                <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[120px]">
                  Month - Year
                </th>
                {monthModuleMatrix.modules.map(mod => (
                  <th
                    key={mod}
                    className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap"
                  >
                    {mod}
                  </th>
                ))}
                <th className="py-1.5 px-3 whitespace-nowrap bg-slate-900 text-white sticky right-0 z-30 min-w-[80px]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[...monthModuleMatrix.rows]
                .sort((a, b) => b.total - a.total || b.highestCount - a.highestCount)
                .map(row => (
                  <tr key={row.monthKey} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                    <td className="py-1 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                      {row.monthLabel}
                    </td>
                    {monthModuleMatrix.modules.map(mod => {
                      const count = row.counts[mod] || 0;
                      const isHighest = row.highestCount > 0 && count === row.highestCount;
                      return (
                        <td
                          key={mod}
                          className={`py-1 px-3 border-r border-slate-200 tabular-nums whitespace-nowrap ${
                            isHighest
                              ? 'bg-[#E6F3F6]'
                              : count > 0
                                ? 'text-slate-600 font-medium'
                                : 'text-slate-300'
                          }`}
                        >
                          {isHighest ? (
                            <span className="font-bold text-[#006B81]">
                              {count}
                            </span>
                          ) : count > 0 ? (
                            count
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                    <td className="py-1 px-3 font-bold text-slate-900 bg-white border-l border-slate-200 tabular-nums sticky right-0 z-10">
                      {row.total}
                    </td>
                  </tr>
                ))}
              {monthModuleMatrix.rows.length > 0 && (
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300 sticky bottom-0 z-20">
                  <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap sticky left-0 z-30 bg-slate-100">
                    Total
                  </td>
                  {monthModuleMatrix.modules.map(mod => (
                    <td
                      key={mod}
                      className="py-1 px-3 border-r border-slate-200 tabular-nums whitespace-nowrap"
                    >
                      {monthModuleMatrix.moduleTotals[mod] || 0}
                    </td>
                  ))}
                  <td className="py-1 px-3 bg-slate-900 text-white tabular-nums sticky right-0 z-30">
                    {monthModuleMatrix.grandTotal}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
