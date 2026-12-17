import React, { useState, useMemo, useRef } from 'react';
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
} from 'lucide-react';
import { useTickets, INITIAL_FILTERS } from '../context/TicketContext';
import { StatusBadge } from '../components/StatusBadge';
import { PriorityBadge } from '../components/PriorityBadge';
import { EmptyState } from '../components/EmptyState';
import { FilteredCountBanner } from '../components/FilteredCountBanner';
import { exportTicketsToExcel } from '../utils/excelExporter';
import { Ticket } from '../types/ticket';
import { getAllTicketsTitle } from '../utils/drilldownTitle';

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

  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [dateRangeError, setDateRangeError] = useState<string | null>(null);
  const [clientQuickSearch, setClientQuickSearch] = useState<string>('');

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

  // Reset pagination when filter changes
  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);

  const paginatedTickets = useMemo(() => {
    const start = (validCurrentPage - 1) * pageSize;
    return filteredTickets.slice(start, start + pageSize);
  }, [filteredTickets, validCurrentPage, pageSize]);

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
    ...(filters.search ? [{ label: 'Search', value: `"${filters.search}"`, onRemove: () => { setFilters(p => ({ ...p, search: '' })); setCurrentPage(1); } }] : []),
    ...(filters.priority !== 'ALL' ? [{ label: 'Priority', value: filters.priority, onRemove: () => { setFilters(p => ({ ...p, priority: 'ALL' })); setCurrentPage(1); } }] : []),
    ...(filters.assignedDepartment !== 'ALL' ? [{ label: 'Current Dept', value: filters.assignedDepartment, onRemove: () => { setFilters(p => ({ ...p, assignedDepartment: 'ALL', status: 'ALL' })); setCurrentPage(1); } }] : []),
    ...(isLiveStoppageDrilldown ? [{ label: 'Live Stoppage', value: 'Yes', onRemove: () => { setFilters(p => ({ ...p, liveStoppage: undefined })); setCurrentPage(1); } }] : []),
    ...(isTempSolDrilldown ? [{ label: 'Temp Sol Given', value: 'Yes', onRemove: () => { setFilters(p => ({ ...p, temporarySolution: undefined })); setCurrentPage(1); } }] : []),
    ...(filters.department !== 'ALL' ? [{ label: 'Dept', value: filters.department, onRemove: () => { setFilters(p => ({ ...p, department: 'ALL' })); setCurrentPage(1); } }] : []),
    ...(filters.client !== 'ALL' ? [{ label: 'Client', value: filters.client, onRemove: () => { setFilters(p => ({ ...p, client: 'ALL' })); setCurrentPage(1); } }] : []),
    ...(filters.module !== 'ALL' ? [{ label: 'Module', value: filters.module, onRemove: () => { setFilters(p => ({ ...p, module: 'ALL' })); setCurrentPage(1); } }] : []),
    ...(filters.status !== 'ALL' ? [{ label: 'Status', value: filters.status, onRemove: () => { setFilters(p => ({ ...p, status: 'ALL' })); setCurrentPage(1); } }] : []),
    ...(filters.fromDate ? [{ label: 'From', value: filters.fromDate, onRemove: () => { setFilters(p => ({ ...p, fromDate: '' })); setCurrentPage(1); } }] : []),
    ...(filters.toDate ? [{ label: 'To', value: filters.toDate, onRemove: () => { setFilters(p => ({ ...p, toDate: '' })); setCurrentPage(1); } }] : []),
  ];

  return (
    <div className="space-y-5">
      {/* Filtered Count Banner */}
      <FilteredCountBanner
        filteredCount={filteredTickets.length}
        totalCount={sourceTickets.length}
        noun="tickets"
        chips={filterChips}
        onClearAll={filterChips.length > 0 ? () => { resetFilters(); setCurrentPage(1); } : undefined}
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
                setCurrentPage(1);
              }}
              className="w-full h-11 pl-10 pr-4 text-sm bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-[#006B81] transition-all"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap md:justify-end">
            {hasActiveFilters && (
              <button
                onClick={() => { resetFilters(); setCurrentPage(1); }}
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
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Priority</label>
            <select
              value={filters.priority}
              onChange={e => {
                setFilters(prev => ({ ...prev, priority: e.target.value }));
                setCurrentPage(1);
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
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Department</label>
            <select
              value={filters.department}
              onChange={e => {
                setFilters(prev => ({ ...prev, department: e.target.value }));
                setCurrentPage(1);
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
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Status</label>
            <select
              value={filters.status}
              onChange={e => {
                setFilters(prev => ({ ...prev, status: e.target.value }));
                setCurrentPage(1);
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
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Client</label>
            <select
              value={filters.client}
              onChange={e => {
                setFilters(prev => ({ ...prev, client: e.target.value }));
                setCurrentPage(1);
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
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Module</label>
            <select
              value={filters.module}
              onChange={e => {
                setFilters(prev => ({ ...prev, module: e.target.value }));
                setCurrentPage(1);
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
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Date Range</label>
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
                  setCurrentPage(1);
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
                  setCurrentPage(1);
                }}
                className={`min-w-0 w-1/2 h-10 px-2 bg-slate-50 border rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81] ${
                  dateRangeError ? 'border-slate-900' : 'border-slate-200'
                }`}
                title="To Date"
              />
            </div>
            {dateRangeError && (
              <p className="text-[11px] font-semibold text-slate-900 mt-1">{dateRangeError}</p>
            )}
          </div>
        </div>
        </div>
      )}

      {/* Split Master-Detail Layout when drilled down into Department, otherwise full-width table */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {(isTotalTicketsDrilldown || isLiveStoppageDrilldown || isTempSolDrilldown || filters.assignedDepartment !== 'ALL' || filters.department !== 'ALL') && clientMetrics.length > 0 && (
          <aside className="w-full lg:w-72 shrink-0 bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden lg:sticky lg:top-4">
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
                    setCurrentPage(1);
                  }}
                  className="text-[11px] font-semibold text-[#006B81] hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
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
                  setCurrentPage(1);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                  filters.client === 'ALL'
                    ? 'bg-[#006B81] text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <span>All Clients</span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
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
                        setFilters(p => ({ ...p, client: isSelected ? 'ALL' : cm.client }));
                        setCurrentPage(1);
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
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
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
        <div className="flex-1 min-w-0 w-full">
          {filteredTickets.length > 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5ECF6] shadow-sm overflow-hidden flex flex-col justify-between">
          {/* Table Top Navigation & Easy Scroll Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-[#E5ECF6] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800">
                {getAllTicketsTitle(filters)} Register
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                ({filteredTickets.length} records)
              </span>
            </div>

            {/* Easy Horizontal Scroll Controls */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">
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
            className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth"
          >
            <table className="w-full text-left text-xs border-collapse">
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
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Last Updated Date</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Priority</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>
                  <th className="py-1.5 px-3 border-r border-slate-800 whitespace-nowrap">Status</th>
                  <th className="py-1.5 px-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedTickets.map((t: Ticket, idx: number) => {
                  const rowSlNo = (currentPage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={t.ticketNo} className="hover:bg-[#E6F3F6]/40 transition-colors group">
                      <td className="py-1 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                        {t.slNo || rowSlNo}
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
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-white">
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
                      <td className="py-1 px-3 text-right whitespace-nowrap">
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

          {/* Pagination Bar */}
          <div className="p-4 border-t border-[#E5ECF6] bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={e => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="py-1 px-2 rounded-lg border border-slate-200 bg-white font-medium text-slate-800"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-slate-400">|</span>
              <span>
                Showing {(validCurrentPage - 1) * pageSize + 1}–
                {Math.min(validCurrentPage * pageSize, filteredTickets.length)} of{' '}
                {filteredTickets.length} tickets
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={validCurrentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-slate-800 px-2">
                Page {validCurrentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={validCurrentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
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
