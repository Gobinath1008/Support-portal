import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  RotateCcw,
  Download,
  Eye,
  ChevronLeft, 
  ChevronRight,
  Filter,
  Users,
  X,
  MousePointerClick,
} from 'lucide-react';
import { useTickets, INITIAL_FILTERS } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { PriorityBadge } from '../components/PriorityBadge';
import { EmptyState } from '../components/EmptyState';
import { FilteredCountBanner } from '../components/FilteredCountBanner';
import { exportTicketsToExcel } from '../utils/excelExporter';
import { Ticket } from '../types/ticket';
import { getAllTicketsTitle } from '../utils/drilldownTitle';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';

// Aging buckets for the Total Tickets drill-down (days since Raised Date)
const AGING_BUCKETS: { key: string; label: string; min: number; max: number; color: string }[] = [
  { key: '0-5', label: '0-5 Days', min: 0, max: 5, color: '#94A3B8' },
  { key: '6-10', label: '6-10 Days', min: 6, max: 10, color: '#38BDF8' },
  { key: '11-20', label: '11-20 Days', min: 11, max: 20, color: '#0284C7' },
  { key: '21-30', label: '21-30 Days', min: 21, max: 30, color: '#006B81' },
  { key: '31-60', label: '31-60 Days', min: 31, max: 60, color: '#0F766E' },
  { key: '61-90', label: '61-90 Days', min: 61, max: 90, color: '#334155' },
  { key: '90+', label: '90+ Days', min: 91, max: Infinity, color: '#0F172A' },
];
const NO_DATE_BUCKET = { key: 'no-date', label: 'No Raised Date', color: '#64748B' };

const ticketAgeDays = (t: Ticket): number | null => {
  if (!t.raisedDate || isNaN(t.raisedDate.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const raised = new Date(t.raisedDate);
  raised.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((today.getTime() - raised.getTime()) / 86400000));
};

const bucketKeyOf = (t: Ticket): string => {
  const d = ticketAgeDays(t);
  if (d === null) return NO_DATE_BUCKET.key;
  return AGING_BUCKETS.find(b => d >= b.min && d <= b.max)?.key || '90+';
};

export const AllTicketsPage: React.FC = () => {
  const {
    tickets,
    allSupportTickets,
    ticketsDetailsAll,
    rawHeaders,
    filters,
    setFilters,
    resetFilters,
    setSelectedTicket,
  } = useTickets();

  const isLiveStoppageDrilldown = (filters as { liveStoppage?: string }).liveStoppage === 'Yes';
  const isTempSolDrilldown = (filters as { temporarySolution?: string }).temporarySolution === 'Yes';
  const isTotalTicketsDrilldown = (filters as { totalTicketsDrilldown?: string }).totalTicketsDrilldown === 'Yes';

  // When drilling down from Dashboard Department-wise Tickets (assignedDepartment filter),
  // use the active open `tickets` list so counts match Dashboard 100%;
  // when drilling down from Live Stoppage or Temp Sol Given KPI, use `ticketsDetailsAll` so all 127 / 51 match.
  const sourceTickets = isLiveStoppageDrilldown || isTempSolDrilldown
    ? (ticketsDetailsAll.length > 0 ? ticketsDetailsAll : tickets)
    : filters.assignedDepartment !== 'ALL'
      ? tickets
      : allSupportTickets.length > 0
        ? allSupportTickets
        : tickets;

  // No pagination: all rows in one scrollable box; rows are added in chunks while scrolling
  const ROW_CHUNK = 200;
  const [visibleCount, setVisibleCount] = useState<number>(ROW_CHUNK);
  const [dateRangeError, setDateRangeError] = useState<string | null>(null);
  const [clientQuickSearch, setClientQuickSearch] = useState<string>('');
  const [agingBucket, setAgingBucket] = useState<string | null>(null);

  // New client selection -> start again from the aging summary
  useEffect(() => {
    setAgingBucket(null);
  }, [filters.client]);

  // Table horizontal scrolling ref & helpers
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const scrollHorizontally = (delta: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  const scrollToPosition = (left: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTo({ left, behavior: 'smooth' });
    }
  };

  // Extract distinct dropdown options (scoped by assignedDepartment when drilled down from Dashboard)
  const filterOptions = useMemo(() => {
    const priorities = new Set<string>();
    const departments = new Set<string>();
    const clients = new Set<string>();
    const modules = new Set<string>();

    const optionBase =
      filters.assignedDepartment !== 'ALL'
        ? sourceTickets.filter(
            t => ((t.assignedDepartment || t.department || '').trim() || 'Unassigned') === filters.assignedDepartment
          )
        : sourceTickets;

    optionBase.forEach(t => {
      if (t.priority) priorities.add(t.priority);
      if (t.department) departments.add(t.department);
      if (t.client) clients.add(t.client);
      if (t.module) modules.add(t.module);
    });

    return {
      priorities: Array.from(priorities).sort(),
      departments: Array.from(departments).sort(),
      clients: Array.from(clients).sort(),
      modules: Array.from(modules).sort(),
    };
  }, [sourceTickets, filters.assignedDepartment]);

  // Apply Search + Filters
  const filteredTickets = useMemo(() => {
    return sourceTickets.filter(t => {
      // 1. Search Query
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        const matchesSearch =
          t.ticketNo.toLowerCase().includes(q) ||
          t.client.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          t.module.toLowerCase().includes(q) ||
          t.supportResource.toLowerCase().includes(q) ||
          t.status.toLowerCase().includes(q) ||
          t.details.toLowerCase().includes(q) ||
          (t.isLiveStoppage && ('live stopage'.includes(q) || 'stoppage'.includes(q)));
        if (!matchesSearch) return false;
      }

      // 2. Priority
      if (filters.priority !== 'ALL' && t.priority !== filters.priority) return false;

      // 3. Department
      if (filters.department !== 'ALL' && t.department !== filters.department) return false;

      // 3b. Assigned / Current Department (from Dashboard Department-wise Tickets click)
      if (filters.assignedDepartment !== 'ALL') {
        const curDept = (t.assignedDepartment || t.department || '').trim() || 'Unassigned';
        if (curDept !== filters.assignedDepartment) return false;
      }

      // 3c. Live Stoppage (from Dashboard Live Stoppage click)
      if (isLiveStoppageDrilldown && !t.isLiveStoppage) {
        return false;
      }

      // 3d. Temp Sol Given (from Dashboard Temp Sol Given click: Live Stoppage + Temp Sol Given)
      if (isTempSolDrilldown) {
        if (!t.isLiveStoppage) return false;
        const ts = (t.temporarySolution || '').trim().toLowerCase();
        if (!ts || ts === 'no' || ts === 'n' || ts === 'false' || ts === '-' || ts === 'na' || ts === 'n/a') {
          return false;
        }
      }

      // 4. Client
      if (filters.client !== 'ALL' && ((t.client || '').trim() || 'Internal') !== filters.client) return false;

      // 5. Module
      if (filters.module !== 'ALL' && t.module !== filters.module) return false;

      // 6. Status (Open / Closed)
      if (filters.status !== 'ALL') {
        const s = (t.status || '').toLowerCase().trim();
        if (filters.status === 'Open' && s !== 'open') return false;
        if (filters.status === 'Closed' && s !== 'closed' && s !== 'close') return false;
      }

      // 7. Raised Date Range (From - To)
      if (filters.fromDate && t.raisedDate) {
        const from = new Date(filters.fromDate);
        from.setHours(0, 0, 0, 0);
        if (t.raisedDate.getTime() < from.getTime()) return false;
      }
      if (filters.toDate && t.raisedDate) {
        const to = new Date(filters.toDate);
        to.setHours(23, 59, 59, 999);
        if (t.raisedDate.getTime() > to.getTime()) return false;
      }

      return true;
    });
  }, [sourceTickets, filters]);

  // Client-wise breakdown for the active department/filters (excluding client filter so all clients stay clickable)
  const clientMetrics = useMemo(() => {
    const base = sourceTickets.filter(t => {
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        const matchesSearch =
          t.ticketNo.toLowerCase().includes(q) ||
          t.client.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          t.module.toLowerCase().includes(q) ||
          t.supportResource.toLowerCase().includes(q) ||
          t.status.toLowerCase().includes(q) ||
          t.details.toLowerCase().includes(q) ||
          (t.isLiveStoppage && ('live stopage'.includes(q) || 'stoppage'.includes(q)));
        if (!matchesSearch) return false;
      }
      if (filters.priority !== 'ALL' && t.priority !== filters.priority) return false;
      if (filters.department !== 'ALL' && t.department !== filters.department) return false;
      if (filters.assignedDepartment !== 'ALL') {
        const curDept = (t.assignedDepartment || t.department || '').trim() || 'Unassigned';
        if (curDept !== filters.assignedDepartment) return false;
      }
      if (isLiveStoppageDrilldown && !t.isLiveStoppage) return false;
      if (isTempSolDrilldown) {
        if (!t.isLiveStoppage) return false;
        const ts = (t.temporarySolution || '').trim().toLowerCase();
        if (!ts || ts === 'no' || ts === 'n' || ts === 'false' || ts === '-' || ts === 'na' || ts === 'n/a') return false;
      }
      if (filters.module !== 'ALL' && t.module !== filters.module) return false;
      if (filters.status !== 'ALL') {
        const s = (t.status || '').toLowerCase().trim();
        if (filters.status === 'Open' && s !== 'open') return false;
        if (filters.status === 'Closed' && s !== 'closed' && s !== 'close') return false;
      }
      if (filters.fromDate && t.raisedDate) {
        const from = new Date(filters.fromDate);
        from.setHours(0, 0, 0, 0);
        if (t.raisedDate.getTime() < from.getTime()) return false;
      }
      if (filters.toDate && t.raisedDate) {
        const to = new Date(filters.toDate);
        to.setHours(23, 59, 59, 999);
        if (t.raisedDate.getTime() > to.getTime()) return false;
      }
      return true;
    });

    const map = new Map<string, number>();
    base.forEach(t => {
      const c = (t.client || '').trim() || 'Internal';
      map.set(c, (map.get(c) || 0) + 1);
    });
    const total = base.length;
    return Array.from(map.entries())
      .map(([client, count]) => ({
        client,
        count,
        percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [sourceTickets, filters]);

  // Aging summary (Total Tickets drill-down): counts per bucket for the selected client / all clients
  const agingSummary = useMemo(() => {
    const counts = new Map<string, number>();
    filteredTickets.forEach(t => {
      const k = bucketKeyOf(t);
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    const total = filteredTickets.length;
    const rows = AGING_BUCKETS.map(b => ({ key: b.key, label: b.label, color: b.color, count: counts.get(b.key) || 0 }));
    const noDate = counts.get(NO_DATE_BUCKET.key) || 0;
    if (noDate > 0) rows.push({ ...NO_DATE_BUCKET, count: noDate });
    return rows.map(r => ({ ...r, sharePercent: total > 0 ? Math.round((r.count / total) * 100) : 0 }));
  }, [filteredTickets]);

  const selectedBucketMeta = agingSummary.find(b => b.key === agingBucket) || null;

  // Rows shown in the register: in Total Tickets drill-down only the clicked aging bucket
  const displayTickets = useMemo(() => {
    if (!isTotalTicketsDrilldown || !agingBucket) return filteredTickets;
    return filteredTickets
      .filter(t => bucketKeyOf(t) === agingBucket)
      .sort((a, b) => (ticketAgeDays(b) ?? -1) - (ticketAgeDays(a) ?? -1));
  }, [filteredTickets, isTotalTicketsDrilldown, agingBucket]);

  // Start again from the top whenever the list changes
  useEffect(() => {
    setVisibleCount(ROW_CHUNK);
    tableContainerRef.current?.scrollTo({ top: 0 });
  }, [displayTickets]);

  const visibleTickets = useMemo(() => displayTickets.slice(0, visibleCount), [displayTickets, visibleCount]);

  const handleTableScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (visibleCount < displayTickets.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 300) {
      setVisibleCount(c => Math.min(c + ROW_CHUNK, displayTickets.length));
    }
  };

  const hasActiveFilters =
    filters.search !== '' ||
    filters.priority !== 'ALL' ||
    filters.department !== 'ALL' ||
    filters.assignedDepartment !== 'ALL' ||
    isLiveStoppageDrilldown ||
    isTempSolDrilldown ||
    filters.client !== 'ALL' ||
    filters.module !== 'ALL' ||
    filters.status !== 'ALL' ||
    filters.fromDate !== '' ||
    filters.toDate !== '';

  // Build filter chips for banner
  const filterChips = [
    ...(filters.search ? [{ label: 'Search', value: `"${filters.search}"`, onRemove: () => { setFilters(p => ({ ...p, search: '' })); } }] : []),
    ...(filters.priority !== 'ALL' ? [{ label: 'Priority', value: filters.priority, onRemove: () => { setFilters(p => ({ ...p, priority: 'ALL' })); } }] : []),
    ...(filters.assignedDepartment !== 'ALL' ? [{ label: 'Current Dept', value: filters.assignedDepartment, onRemove: () => { setFilters(p => ({ ...p, assignedDepartment: 'ALL', status: 'ALL' })); } }] : []),
    ...(isLiveStoppageDrilldown ? [{ label: 'Live Stoppage', value: 'Yes', onRemove: () => { setFilters(p => ({ ...p, liveStoppage: undefined })); } }] : []),
    ...(isTempSolDrilldown ? [{ label: 'Temp Sol Given', value: 'Yes', onRemove: () => { setFilters(p => ({ ...p, temporarySolution: undefined })); } }] : []),
    ...(filters.department !== 'ALL' ? [{ label: 'Dept', value: filters.department, onRemove: () => { setFilters(p => ({ ...p, department: 'ALL' })); } }] : []),
    ...(filters.client !== 'ALL' ? [{ label: 'Client', value: filters.client, onRemove: () => { setFilters(p => ({ ...p, client: 'ALL' })); } }] : []),
    ...(filters.module !== 'ALL' ? [{ label: 'Module', value: filters.module, onRemove: () => { setFilters(p => ({ ...p, module: 'ALL' })); } }] : []),
    ...(filters.status !== 'ALL' ? [{ label: 'Status', value: filters.status, onRemove: () => { setFilters(p => ({ ...p, status: 'ALL' })); } }] : []),
    ...(filters.fromDate ? [{ label: 'From', value: filters.fromDate, onRemove: () => { setFilters(p => ({ ...p, fromDate: '' })); } }] : []),
    ...(filters.toDate ? [{ label: 'To', value: filters.toDate, onRemove: () => { setFilters(p => ({ ...p, toDate: '' })); } }] : []),
  ];

  return (
    <div className="space-y-5">
      {/* Filtered Count Banner */}
      <FilteredCountBanner
        filteredCount={filteredTickets.length}
        totalCount={sourceTickets.length}
        noun="tickets"
        chips={filterChips}
        onClearAll={filterChips.length > 0 ? () => { resetFilters(); } : undefined}
      />

      {/* Search & Export Toolbar (hidden when drilled down from Dashboard Department-wise Tickets) */}
      {filters.assignedDepartment === 'ALL' && (
        <div className="bg-white rounded-2xl border border-[#E5ECF6] p-4 sm:p-5 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 w-full max-w-2xl">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by Ticket No, Client, Dept, Module, Assignee, Details..."
              value={filters.search}
              onChange={e => {
                setFilters(prev => ({ ...prev, search: e.target.value }));
              }}
              className="w-full h-11 pl-10 pr-4 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#006B81] transition-all"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap md:justify-end">
            {hasActiveFilters && (
              <button
                onClick={() => { resetFilters(); }}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        </div>

        {/* 8 Independent Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
          {/* 1. Priority */}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Priority</label>
            <select
              value={filters.priority}
              onChange={e => {
                setFilters(prev => ({ ...prev, priority: e.target.value }));
              }}
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/15 focus:border-blue-500"
            >
              <option value="ALL">All Priorities</option>
              {filterOptions.priorities.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {/* 2. Department */}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Department</label>
            <select
              value={filters.department}
              onChange={e => {
                setFilters(prev => ({ ...prev, department: e.target.value }));
              }}
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/15 focus:border-blue-500"
            >
              <option value="ALL">All Departments</option>
              {filterOptions.departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* 3. Status (Open / Closed) */}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Status</label>
            <select
              value={filters.status}
              onChange={e => {
                setFilters(prev => ({ ...prev, status: e.target.value }));
              }}
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:border-[#006B81]"
            >
              <option value="ALL">All (Open &amp; Closed)</option>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          {/* 4. Client */}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Client</label>
            <select
              value={filters.client}
              onChange={e => {
                setFilters(prev => ({ ...prev, client: e.target.value }));
              }}
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:border-[#006B81]"
            >
              <option value="ALL">All Clients</option>
              {filterOptions.clients.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {/* 5. Module */}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Module</label>
            <select
              value={filters.module}
              onChange={e => {
                setFilters(prev => ({ ...prev, module: e.target.value }));
              }}
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 outline-none focus:border-[#006B81]"
            >
              <option value="ALL">All Modules</option>
              {filterOptions.modules.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* 6. Raised Date Range */}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Date Range</label>
            <div className="flex min-w-0 items-center gap-2">
              <input
                type="date"
                value={filters.fromDate}
                max={filters.toDate || undefined}
                onChange={e => {
                  const val = e.target.value;
                  if (val && filters.toDate && val > filters.toDate) {
                    setDateRangeError('From Date must be earlier than To Date');
                    return;
                  }
                  setDateRangeError(null);
                  setFilters(prev => ({ ...prev, fromDate: val }));
                }}
                className={`min-w-0 w-1/2 h-10 px-2 bg-slate-50 border rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81] ${
                  dateRangeError ? 'border-slate-900' : 'border-slate-200'
                }`}
                title="From Date"
              />
              <input
                type="date"
                value={filters.toDate}
                min={filters.fromDate || undefined}
                onChange={e => {
                  const val = e.target.value;
                  if (val && filters.fromDate && val < filters.fromDate) {
                    setDateRangeError('To Date must be greater than From Date');
                    return;
                  }
                  setDateRangeError(null);
                  setFilters(prev => ({ ...prev, toDate: val }));
                }}
                className={`min-w-0 w-1/2 h-10 px-2 bg-slate-50 border rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81] ${
                  dateRangeError ? 'border-slate-900' : 'border-slate-200'
                }`}
                title="To Date"
              />
            </div>
            {dateRangeError && (
              <p className="text-xs font-semibold text-slate-900 mt-1">{dateRangeError}</p>
            )}
          </div>
        </div>
        </div>
      )}

      {/* Split Master-Detail Layout when drilled down into Department, otherwise full-width table */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {(isTotalTicketsDrilldown || isLiveStoppageDrilldown || isTempSolDrilldown || filters.assignedDepartment !== 'ALL' || filters.department !== 'ALL') && clientMetrics.length > 0 && (
          <aside className="w-full lg:w-72 shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden lg:sticky lg:top-[72px]">
            <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 text-[#006B81] shrink-0" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wide truncate">
                  Clients ({clientMetrics.length})
                </span>
              </div>
              {filters.client !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    setFilters(p => ({ ...p, client: 'ALL' }));
                  }}
                  className="text-xs font-semibold text-[#006B81] hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  <span>Clear</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {clientMetrics.length > 5 && (
              <div className="p-2.5 border-b border-slate-100">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search client..."
                    value={clientQuickSearch}
                    onChange={e => setClientQuickSearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#006B81]"
                  />
                </div>
              </div>
            )}

            <div className="p-2 space-y-1 max-h-[65vh] overflow-y-auto">
              <button
                type="button"
                onClick={() => {
                  setFilters(p => ({ ...p, client: 'ALL' }));
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  filters.client === 'ALL'
                    ? 'bg-[#006B81] text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <span>All Clients</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums ${
                    filters.client === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {clientMetrics.reduce((acc, c) => acc + c.count, 0)}
                </span>
              </button>

              {clientMetrics
                .filter(cm =>
                  !clientQuickSearch.trim() ||
                  cm.client.toLowerCase().includes(clientQuickSearch.toLowerCase().trim())
                )
                .map(cm => {
                  const isSelected = filters.client === cm.client;
                  return (
                    <button
                      type="button"
                      key={cm.client}
                      onClick={() => {
                        setFilters(p => ({ ...p, client: cm.client }));
                      }}
                      title={`${cm.client} (${cm.count} tickets • ${cm.percentage}%)`}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#006B81] text-white font-semibold'
                          : 'text-slate-700 hover:bg-[#E6F3F6]/60 font-medium'
                      }`}
                    >
                      <span className="truncate flex-1">{cm.client}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums shrink-0 ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {cm.count}
                      </span>
                    </button>
                  );
                })}
            </div>
          </aside>
        )}

        {/* Main Tickets Table Card */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {isTotalTicketsDrilldown && (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    Aging – {filters.client === 'ALL' ? 'All Clients' : filters.client}
                  </h2>
                  <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap">(days since Raised Date)</span>
                </div>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums shrink-0">
                  {filteredTickets.length} Tickets
                </span>
              </div>

              <SupportAgingBarChart
                buckets={agingSummary.filter(b => b.count > 0 || b.key !== NO_DATE_BUCKET.key)}
                colors={agingSummary.map(b => b.color)}
                centerLabel="Tickets"
                activeLabel={selectedBucketMeta?.label ?? null}
                cardsGridClassName="grid grid-cols-2 md:grid-cols-4 gap-3"
                onBucketClick={b => {
                  if (b.count === 0) return;
                  setAgingBucket(b.key);
                }}
              />
            </div>
          )}

          {isTotalTicketsDrilldown && !agingBucket ? (
            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 flex flex-col items-center justify-center text-center gap-1.5">
              <MousePointerClick className="w-6 h-6 text-[#006B81]" />
              <p className="text-sm font-semibold text-slate-800">Click an aging box to see its tickets</p>
              <p className="text-xs text-slate-500">Select a client on the left to see that client's aging.</p>
            </div>
          ) : displayTickets.length > 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between">
          {/* Table Top Navigation & Easy Scroll Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                {isTotalTicketsDrilldown && selectedBucketMeta
                  ? `${filters.client === 'ALL' ? 'All Clients' : filters.client} – ${selectedBucketMeta.label}`
                  : `${getAllTicketsTitle(filters)} Register`}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                ({displayTickets.length} records)
              </span>
              {isTotalTicketsDrilldown && agingBucket && (
                <button
                  type="button"
                  onClick={() => { setAgingBucket(null); }}
                  className="text-xs font-semibold text-[#006B81] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  Close <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Easy Horizontal Scroll Controls */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl shadow-2xs">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider px-2">
                Quick Scroll:
              </span>
              <button
                onClick={() => scrollToPosition(0)}
                title="Scroll to beginning"
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Start
              </button>
              <button
                onClick={() => scrollHorizontally(-350)}
                title="Scroll left"
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => scrollHorizontally(350)}
                title="Scroll right"
                className="p-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={tableContainerRef}
            onScroll={handleTableScroll}
            className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth"
          >
            <table className="w-full text-left text-xs border-collapse [&_tbody_td]:h-9">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[50px]">
                    Sl No
                  </th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[50px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[150px]">
                    Ticket No
                  </th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Ticket Status</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                  {isTotalTicketsDrilldown && (
                    <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Days Pending</th>
                  )}
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Last Updated Date</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Priority</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                  <th className="py-1.5 px-3 whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleTickets.map((t: Ticket, idx: number) => {
                  const rowSlNo = idx + 1;
                  return (
                    <tr key={t.ticketNo} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                      <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                        {rowSlNo}
                      </td>
                      <td className="py-1 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-[50px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setSelectedTicket(t)}
                            className="text-[#006B81] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                          >
                            {t.ticketNo}
                          </button>
                          {t.isLiveStoppage && (
                            <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-slate-900 text-white">
                              Stoppage
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                        {t.assignedDepartment || t.department}
                      </td>
                      <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                        {t.ticketStatus || '—'}
                      </td>
                      <td className="py-1 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap">
                        {t.raisedDateFormatted}
                      </td>
                      {isTotalTicketsDrilldown && (
                        <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap font-semibold tabular-nums text-slate-800">
                          {ticketAgeDays(t) ?? '—'}
                        </td>
                      )}
                      <td className="py-1 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap">
                        {t.lastUpdatedFormatted || '—'}
                      </td>
                      <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className="py-1 px-3 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                        {t.client}
                      </td>
                      <td className="py-1 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                        {t.module}
                      </td>
                      <td className="py-1 px-3 border-r border-slate-200 whitespace-nowrap">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="py-1 px-3 whitespace-nowrap">
                        <button
                          onClick={() => setSelectedTicket(t)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#006B81] bg-[#E6F3F6] hover:bg-[#d6ebf0] transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer: row count (no page switching) */}
          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Showing <span className="font-semibold text-slate-800 tabular-nums">{displayTickets.length}</span> tickets
            </span>
            {visibleTickets.length < displayTickets.length && (
              <span className="text-slate-500 tabular-nums">
                Loaded {visibleTickets.length} – scroll down for more
              </span>
            )}
          </div>
        </div>
      ) : (
        <EmptyState
          title="No matching tickets found"
          message="No records match your active search terms and filter criteria. Try resetting your filters to view all imported tickets."
          onReset={resetFilters}
          resetLabel="Clear All Filters"
        />
      )}
        </div>
      </div>
    </div>
  );
};
