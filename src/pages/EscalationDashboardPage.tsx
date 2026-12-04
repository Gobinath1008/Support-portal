import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  TrendingUp,
  Upload,
  Download,
  FileSpreadsheet,
  Calendar,
  CalendarOff,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  X,
  UploadCloud,
  Sparkles,
  Link2,
  Users,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { EscalationTicket, EscalationDay, EscalationFileMeta } from '../types/escalation';
import { Ticket } from '../types/ticket';
import { parseDateToMidnight } from '../utils/excelParser';
import {
  loadEscalationData,
  saveEscalationData,
  parseEscalationWorkbook,
  syncEscalationWithMainTickets,
  exportEscalationToExcel,
  downloadSampleEscalationTemplate,
} from '../utils/escalationParser';
import { uploadPortalJson } from '../utils/cloudSync';
import { StatusBadge } from '../components/StatusBadge';
import { PriorityBadge } from '../components/PriorityBadge';
import { SupportAgingBarChart } from '../components/charts/SupportAgingBarChart';
import { computeAgingBuckets } from '../utils/ticketMetrics';

interface EscalationDashboardPageProps {
  initialDay?: EscalationDay;
}

export const EscalationDashboardPage: React.FC<EscalationDashboardPageProps> = ({
  initialDay = 'wednesday',
}) => {
  const { tickets: mainTickets, allSupportTickets, ticketsDetailsAll, activePage, setActivePage, setSelectedAgingBucket, setToastMessage } = useTickets();
  const supportSourceTickets = allSupportTickets.length > 0 ? allSupportTickets : mainTickets;

  // Determine active day based on activePage or props
  const [activeDay, setActiveDay] = useState<EscalationDay>(() => {
    if (activePage === 'escalation-friday') return 'friday';
    return initialDay;
  });

  useEffect(() => {
    if (activePage === 'escalation-friday') setActiveDay('friday');
    else if (activePage === 'escalation-wednesday') setActiveDay('wednesday');
  }, [activePage]);

  // Escalation data state for active day
  const [escalationTickets, setEscalationTickets] = useState<EscalationTicket[]>([]);
  const [fileMeta, setFileMeta] = useState<EscalationFileMeta | null>(null);

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Table horizontal scrolling ref & register section scroll ref
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const registerSectionRef = useRef<HTMLDivElement>(null);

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
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRegion, setFilterRegion] = useState('ALL');
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterTeam, setFilterTeam] = useState('ALL');
  const [filterClient, setFilterClient] = useState('ALL');
  const [clientQuickSearch, setClientQuickSearch] = useState('');
  const [filterOnlyNoTargetDate, setFilterOnlyNoTargetDate] = useState(false);
  const [filterOnlyOverdueTargetDate, setFilterOnlyOverdueTargetDate] = useState(false);

  // Modal state for viewing tickets without target date or with overdue target date
  const [targetModalMode, setTargetModalMode] = useState<'none' | 'missing' | 'overdue'>('none');
  const [modalSearchQuery, setModalSearchQuery] = useState('');

  // Listen for top-right header Upload Escalation button click
  useEffect(() => {
    const onOpenUpload = () => setIsUploadOpen(true);
    window.addEventListener('open-escalation-upload', onOpenUpload);
    return () => window.removeEventListener('open-escalation-upload', onOpenUpload);
  }, []);

  // Reset staged upload state when modal closes
  useEffect(() => {
    if (!isUploadOpen) {
      setStagedFile(null);
      setUploadError(null);
      setIsDragging(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }, [isUploadOpen]);

  // Global Enter / Escape key support when upload modal is open
  useEffect(() => {
    if (!isUploadOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && stagedFile && !isProcessing) {
        e.preventDefault();
        handleFileUpload(stagedFile);
      } else if (e.key === 'Escape' && !isProcessing) {
        setIsUploadOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isUploadOpen, stagedFile, isProcessing]);

  // Load from storage whenever activeDay changes or cloud sync updates storage
  useEffect(() => {
    const loadAndSync = () => {
      const loaded = loadEscalationData(activeDay);
      const synced = syncEscalationWithMainTickets(loaded.tickets, supportSourceTickets, ticketsDetailsAll);
      setEscalationTickets(synced);
      setFileMeta(loaded.meta);
    };
    loadAndSync();
    window.addEventListener('escalation-data-updated', loadAndSync);
    return () => window.removeEventListener('escalation-data-updated', loadAndSync);
  }, [activeDay, supportSourceTickets, ticketsDetailsAll]);

  // Handle single-workbook file upload (parses both Wednesday & Friday sheets)
  const handleFileUpload = async (file: File) => {
    setUploadError(null);
    setIsProcessing(true);
    try {
      const result = await parseEscalationWorkbook(file, supportSourceTickets, activeDay, ticketsDetailsAll);
      if (result.success) {
        const loadedParts: string[] = [];
        if (result.wednesday) {
          saveEscalationData('wednesday', result.wednesday.tickets, result.wednesday.meta);
          uploadPortalJson('portal/escalation-wednesday.json', result.wednesday);
          loadedParts.push(`Wednesday (${result.wednesday.tickets.length})`);
        }
        if (result.friday) {
          saveEscalationData('friday', result.friday.tickets, result.friday.meta);
          uploadPortalJson('portal/escalation-friday.json', result.friday);
          loadedParts.push(`Friday (${result.friday.tickets.length})`);
        }

        const activeResult = activeDay === 'friday' ? (result.friday || result.wednesday) : (result.wednesday || result.friday);
        if (activeResult) {
          setEscalationTickets(activeResult.tickets);
          setFileMeta(activeResult.meta);
        }
        setToastMessage(`Loaded ${loadedParts.join(' & ')} escalations from ${file.name}`);
        window.dispatchEvent(new CustomEvent('escalation-data-updated'));
        setIsUploadOpen(false);
      } else {
        setUploadError(result.error || 'Failed to parse escalation file.');
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Error uploading file.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Fast map of main tickets
  const mainTicketMap = useMemo(() => {
    const map = new Map<string, Ticket>();
    mainTickets.forEach(mt => {
      if (mt.ticketNo) map.set(mt.ticketNo.toLowerCase().trim(), mt);
    });
    return map;
  }, [mainTickets]);

  // Escalation tickets already filtered by Support Analysis status during parse/sync
  const syncedTickets = useMemo(() => {
    return escalationTickets;
  }, [escalationTickets]);

  // Convert synced escalation tickets to main tickets format for aging computation
  const escalationMainTickets = useMemo(() => {
    return syncedTickets
      .map(st => {
        const mt = mainTicketMap.get(st.ticketNo.toLowerCase().trim());
        if (!mt) return null;
        let raisedDate = mt.raisedDate;
        if (!raisedDate && st.ticketRaisedDate && st.ticketRaisedDate !== '—') {
          const parsed = new Date(st.ticketRaisedDate);
          if (!isNaN(parsed.getTime())) raisedDate = parsed;
        }
        return {
          ...mt,
          department: st.currentDepartment || mt.department,
          status: st.currentStatus || mt.status,
          raisedDate,
        };
      })
      .filter((mt): mt is Ticket => Boolean(mt));
  }, [syncedTickets, mainTicketMap]);

  // Compute aging buckets specifically for synced escalation tickets
  const escalationAgingBuckets = useMemo(() => {
    return computeAgingBuckets(escalationMainTickets);
  }, [escalationMainTickets]);

  const escalationAgingPendingCount = useMemo(() => {
    return escalationAgingBuckets.reduce((acc, b) => acc + b.count, 0);
  }, [escalationAgingBuckets]);

  // Fast map to check if a main ticket has target dates committed
  // Check whether an escalation ticket has NO Publish Date set in Tickets Details
  const isTicketMissingTargetDate = (t: EscalationTicket) => {
    const td = t.targetDate ? String(t.targetDate).trim() : '';
    if (td && td !== '—' && td !== '-' && td.toLowerCase() !== 'n/a' && td.toLowerCase() !== '#n/a' && td.toLowerCase() !== 'none') {
      return false;
    }
    return true;
  };

  // Synced escalation tickets without committed target date
  const withoutTargetDateTickets = useMemo(() => {
    return syncedTickets.filter(isTicketMissingTargetDate);
  }, [syncedTickets]);

  // Map of Tickets Details Publish Date (Date objects) for accurate overdue calculation
  const tdPublishDateMap = useMemo(() => {
    const map = new Map<string, Date>();
    ticketsDetailsAll.forEach(t => {
      if (t.ticketNo && t.publishDate) {
        map.set(t.ticketNo.toLowerCase().trim(), t.publishDate);
      }
    });
    return map;
  }, [ticketsDetailsAll]);

  // Returns > 0 days if ticket HAS a target date that has crossed today, else 0
  const getTargetDateOverdueDays = (t: EscalationTicket): number => {
    if (isTicketMissingTargetDate(t)) return 0;
    const rawDate = tdPublishDateMap.get(t.ticketNo.toLowerCase().trim()) || parseDateToMidnight(t.targetDate);
    if (!rawDate || isNaN(rawDate.getTime())) return 0;
    const targetMid = new Date(rawDate);
    targetMid.setHours(0, 0, 0, 0);
    const todayMid = new Date();
    todayMid.setHours(0, 0, 0, 0);
    if (targetMid.getTime() >= todayMid.getTime()) return 0;
    return Math.round((todayMid.getTime() - targetMid.getTime()) / 86400000);
  };

  // Synced escalation tickets that HAVE a target date and have crossed today
  const withTargetDateOverdueTickets = useMemo(() => {
    return syncedTickets
      .filter(t => getTargetDateOverdueDays(t) > 0)
      .sort((a, b) => getTargetDateOverdueDays(b) - getTargetDateOverdueDays(a));
  }, [syncedTickets, tdPublishDateMap]);

  const activeModalTickets = useMemo(() => {
    if (targetModalMode === 'overdue') return withTargetDateOverdueTickets;
    if (targetModalMode === 'missing') return withoutTargetDateTickets;
    return [];
  }, [targetModalMode, withTargetDateOverdueTickets, withoutTargetDateTickets]);

  // Filtered tickets for the modal
  const filteredModalTickets = useMemo(() => {
    if (!modalSearchQuery.trim()) return activeModalTickets;
    const q = modalSearchQuery.toLowerCase().trim();
    return activeModalTickets.filter(t =>
      t.ticketNo.toLowerCase().includes(q) ||
      t.client.toLowerCase().includes(q) ||
      t.module.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.currentDepartment.toLowerCase().includes(q) ||
      t.currentStatus.toLowerCase().includes(q)
    );
  }, [activeModalTickets, modalSearchQuery]);

  // Client-wise Metrics calculation (only from SYNCED tickets)
  const clientMetrics = useMemo(() => {
    const counts: Record<string, number> = {};
    syncedTickets.forEach(t => {
      const c = t.client?.trim() || 'Unknown Client';
      if (c && c !== '—') {
        counts[c] = (counts[c] || 0) + 1;
      }
    });

    const total = syncedTickets.length;
    return Object.entries(counts)
      .map(([client, count]) => ({
        client,
        count,
        percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [syncedTickets]);

  // Filter options (only from SYNCED tickets)
  const filterOptions = useMemo(() => {
    const regions = new Set<string>();
    const priorities = new Set<string>();
    const teams = new Set<string>();
    const clients = new Set<string>();

    syncedTickets.forEach(t => {
      if (t.region && t.region !== '—') regions.add(t.region);
      if (t.priority && t.priority !== '—') priorities.add(t.priority);
      if (t.responsibleTeam && t.responsibleTeam !== '—') teams.add(t.responsibleTeam);
      if (t.client && t.client !== '—') clients.add(t.client);
    });

    return {
      regions: Array.from(regions).sort(),
      priorities: Array.from(priorities).sort(),
      teams: Array.from(teams).sort(),
      clients: Array.from(clients).sort(),
    };
  }, [syncedTickets]);

  // Filtered tickets (strictly SYNCED only)
  const filteredTickets = useMemo(() => {
    return syncedTickets.filter(t => {
      if (filterOnlyNoTargetDate && !isTicketMissingTargetDate(t)) return false;
      if (filterOnlyOverdueTargetDate && getTargetDateOverdueDays(t) <= 0) return false;
      if (filterRegion !== 'ALL' && t.region !== filterRegion) return false;
      if (filterPriority !== 'ALL' && t.priority !== filterPriority) return false;
      if (filterTeam !== 'ALL' && t.responsibleTeam !== filterTeam) return false;
      if (filterClient !== 'ALL' && t.client !== filterClient) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          t.ticketNo.toLowerCase().includes(q) ||
          t.client.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.module.toLowerCase().includes(q) ||
          t.responsibleTeam.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [syncedTickets, filterOnlyNoTargetDate, filterOnlyOverdueTargetDate, tdPublishDateMap, filterRegion, filterPriority, filterTeam, filterClient, searchQuery]);

  // KPI calculations
  const totalUploaded = escalationTickets.length;
  const syncedCount = syncedTickets.length;
  const totalSheetCount = fileMeta?.rawRecordCount ?? totalUploaded;

  return (
    <div className="space-y-6">
      {/* 1. File Status & KPI Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Escalations (Clickable to scroll to Register) */}
        <div
          onClick={() => registerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          className="bg-white hover:bg-[#E6F3F6]/40 rounded-xl border border-slate-200 hover:border-[#006B81] p-4 flex items-center gap-3.5 cursor-pointer transition-all group select-none"
          title={`Click to scroll to ${activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} Escalation Register`}
        >
          <div className="w-10 h-10 rounded-xl bg-[#E6F3F6] text-[#006B81] flex items-center justify-center shrink-0 border border-[#006B81]/20 group-hover:scale-105 transition-transform">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
              Total Escalations
            </span>
            <span className="text-xl font-black text-slate-900">{totalSheetCount}</span>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-slate-500 block">
                {totalSheetCount} in {activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} Excel sheet
              </span>
              <span className="text-[10px] font-bold text-[#006B81] group-hover:underline">
                Register ↓
              </span>
            </div>
          </div>
        </div>

        {/* With Target Date Overdue Card (Clickable to view details) */}
        <div
          onClick={() => {
            setModalSearchQuery('');
            setTargetModalMode('overdue');
          }}
          className="bg-white hover:bg-[#E6F3F6]/40 rounded-xl border border-slate-200 hover:border-[#006B81] p-4 flex items-center gap-3.5 cursor-pointer transition-all group relative select-none"
          title="Click to view escalation tickets whose target date has crossed"
        >
          <div className="w-10 h-10 rounded-xl bg-[#006B81] text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Clock className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider block truncate">
                With Target Date Overdue
              </span>
              <span className="text-[10px] font-bold text-white bg-slate-900 px-2 py-0.5 rounded-full shrink-0">
                Overdue
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-black text-slate-900">
                {withTargetDateOverdueTickets.length}
              </span>
              <span className="text-xs text-slate-400">/ {syncedCount} tickets</span>
            </div>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-slate-500 font-medium block">
                Target date crossed
              </span>
              <span className="text-[10px] font-bold text-[#006B81] group-hover:underline flex items-center gap-0.5">
                View Details →
              </span>
            </div>
          </div>
        </div>

        {/* Without Target Date Card (Clickable to view details) */}
        <div
          onClick={() => {
            setModalSearchQuery('');
            setTargetModalMode('missing');
          }}
          className="bg-white hover:bg-[#E6F3F6]/40 rounded-xl border border-slate-200 hover:border-[#006B81] p-4 flex items-center gap-3.5 cursor-pointer transition-all group relative select-none"
          title="Click to view all tickets without target date"
        >
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <CalendarOff className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider block truncate">
                Without Target Date
              </span>
              <span className="text-[10px] font-bold text-[#006B81] bg-[#E6F3F6] px-2 py-0.5 rounded-full border border-[#006B81]/30 shrink-0">
                Action Needed
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-xl font-black text-slate-900">
                {withoutTargetDateTickets.length}
              </span>
              <span className="text-xs text-slate-400">/ {syncedCount} tickets</span>
            </div>
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[10px] text-slate-500 font-medium block">
                Target date not committed
              </span>
              <span className="text-[10px] font-bold text-[#006B81] group-hover:underline flex items-center gap-0.5">
                View Details →
              </span>
            </div>
          </div>
        </div>

        {/* Current Active Sheet File */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E6F3F6] text-[#006B81] flex items-center justify-center shrink-0 border border-[#006B81]/20">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Active Sheet
            </span>
            <span className="text-xs font-bold text-slate-900 truncate block">
              {fileMeta?.fileName || 'No file uploaded'}
            </span>
            <span className="text-[10px] text-slate-500 block">
              {fileMeta ? `Uploaded ${fileMeta.uploadedAt}` : 'Upload sheet to start'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Support Action Pending – Aging Details (Live Escalations) */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                Escalation Pending - Aging Details
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-white uppercase tracking-wider">
                Aging Risk
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Days pending since ticket raised date (excludes resolved & closed)
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#E6F3F6] text-[#006B81] border border-[#006B81]/30">
            {escalationAgingPendingCount} Pending
          </span>
        </div>
        <SupportAgingBarChart
          buckets={escalationAgingBuckets}
          onBucketClick={bucket => setSelectedAgingBucket(bucket)}
        />
      </div>

      {/* 3. Search & Filter Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Search Input */}
          <div className="relative min-w-[240px] flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search Ticket No, Client, Description, Module..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-10 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-[#006B81]"
            />
          </div>

          {/* Client Filter */}
          <select
            value={filterClient}
            onChange={e => setFilterClient(e.target.value)}
            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-[#006B81] max-w-[160px] truncate"
          >
            <option value="ALL">All Clients ({clientMetrics.length})</option>
            {clientMetrics.map(cm => (
              <option key={cm.client} value={cm.client}>
                {cm.client} ({cm.count})
              </option>
            ))}
          </select>

          {/* Region */}
          <select
            value={filterRegion}
            onChange={e => setFilterRegion(e.target.value)}
            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-[#006B81]"
          >
            <option value="ALL">All Regions</option>
            {filterOptions.regions.map(r => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          {/* Priority */}
          <select
            value={filterPriority}
            onChange={e => setFilterPriority(e.target.value)}
            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-[#006B81]"
          >
            <option value="ALL">All Priorities</option>
            {filterOptions.priorities.map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          {/* Team */}
          <select
            value={filterTeam}
            onChange={e => setFilterTeam(e.target.value)}
            className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-[#006B81]"
          >
            <option value="ALL">All Teams</option>
            {filterOptions.teams.map(t => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>

          {/* Quick Filter: With Target Date Overdue */}
          <button
            type="button"
            onClick={() => {
              setFilterOnlyOverdueTargetDate(!filterOnlyOverdueTargetDate);
              if (!filterOnlyOverdueTargetDate) setFilterOnlyNoTargetDate(false);
            }}
            className={`h-10 px-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
              filterOnlyOverdueTargetDate
                ? 'bg-[#006B81] text-white border-[#006B81]'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            title="Toggle filter: Only show tickets with overdue target date"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Target Overdue ({withTargetDateOverdueTickets.length})</span>
            {filterOnlyOverdueTargetDate && <X className="w-3 h-3 ml-0.5" />}
          </button>

          {/* Quick Filter: Without Target Date */}
          <button
            type="button"
            onClick={() => {
              setFilterOnlyNoTargetDate(!filterOnlyNoTargetDate);
              if (!filterOnlyNoTargetDate) setFilterOnlyOverdueTargetDate(false);
            }}
            className={`h-10 px-3 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
              filterOnlyNoTargetDate
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            title="Toggle filter: Only show tickets without target date"
          >
            <CalendarOff className="w-3.5 h-3.5" />
            <span>Without Target ({withoutTargetDateTickets.length})</span>
            {filterOnlyNoTargetDate && <X className="w-3 h-3 ml-0.5" />}
          </button>

          {(searchQuery || filterRegion !== 'ALL' || filterPriority !== 'ALL' || filterTeam !== 'ALL' || filterClient !== 'ALL' || filterOnlyNoTargetDate || filterOnlyOverdueTargetDate) && (
            <button
              onClick={() => {
                setSearchQuery('');
                setFilterRegion('ALL');
                setFilterPriority('ALL');
                setFilterTeam('ALL');
                setFilterClient('ALL');
                setFilterOnlyNoTargetDate(false);
                setFilterOnlyOverdueTargetDate(false);
              }}
              className="h-10 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 4. Escalation Table */}
      {syncedCount === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#E6F3F6] text-[#006B81] flex items-center justify-center mx-auto mb-4 border border-[#006B81]/20">
            <Upload className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {totalUploaded > 0
              ? `No Matched Tickets Found (${totalUploaded} uploaded, 0 synced)`
              : `No ${activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} Escalation Sheet Uploaded`}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5">
            {totalUploaded > 0
              ? 'Only tickets that match Ticket No with the Main Dashboard are displayed here. None of the tickets in the uploaded sheet matched any active ticket in the main dashboard.'
              : `Upload your ${activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} Excel escalation roster. Tickets matching the Main Dashboard will automatically have their Status, Action, and Department updated live!`}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => downloadSampleEscalationTemplate(activeDay)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Download Template
            </button>
            <button
              onClick={() => setIsUploadOpen(true)}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#006B81] hover:bg-[#005567] cursor-pointer"
            >
              Upload Excel Sheet
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-4 items-start">
          {/* Left Client List Sidebar */}
          {clientMetrics.length > 0 && (
            <aside className="w-full lg:w-72 shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden lg:sticky lg:top-4">
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-[#006B81] shrink-0" />
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wide truncate">
                    Clients ({clientMetrics.length})
                  </span>
                </div>
                {filterClient !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setFilterClient('ALL')}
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
                  onClick={() => setFilterClient('ALL')}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                    filterClient === 'ALL'
                      ? 'bg-[#006B81] text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <span>All Clients</span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                      filterClient === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {syncedCount}
                  </span>
                </button>

                {clientMetrics
                  .filter(cm =>
                    !clientQuickSearch.trim() ||
                    cm.client.toLowerCase().includes(clientQuickSearch.toLowerCase().trim())
                  )
                  .map(cm => {
                    const isSelected = filterClient === cm.client;
                    return (
                      <button
                        type="button"
                        key={cm.client}
                        onClick={() => setFilterClient(isSelected ? 'ALL' : cm.client)}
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

          <div ref={registerSectionRef} className="flex-1 min-w-0 w-full bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between scroll-mt-4">
          {/* Table Top Navigation & Easy Scroll Toolbar */}
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800">
                {activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} Escalation Register
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                ({filteredTickets.length} of {syncedCount} records)
              </span>
              {filterOnlyOverdueTargetDate && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#006B81] text-white text-[10px] font-bold">
                  <Clock className="w-3 h-3" />
                  Showing Only Tickets With Target Date Overdue
                </span>
              )}
              {filterOnlyNoTargetDate && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold">
                  <CalendarOff className="w-3 h-3 text-[#38BDF8]" />
                  Showing Only Tickets Without Target Date
                </span>
              )}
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
            className="overflow-x-auto max-h-[70vh] overflow-y-auto scroll-smooth"
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-20">
                <tr>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[50px]">
                    Sl No
                  </th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[50px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[150px]">
                    Ticket No
                  </th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Region</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Type</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Priority</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Escalated On</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                  <th className="py-3 px-3 border-r border-slate-800 min-w-[200px]">Description</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Responsible Team</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap bg-[#006B81] text-white">
                    Current Dept (Live)
                  </th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Sheet Status</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap bg-[#006B81] text-white">
                    Current Status (Live)
                  </th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>
                  <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Target Date</th>
                  <th className="py-3 px-3 border-r border-slate-800 min-w-[180px]">Costcenter Remarks</th>
                  <th className="py-3 px-3 border-r border-slate-800 min-w-[180px]">Operations Remarks</th>
                  <th className="py-3 px-3 whitespace-nowrap">New Target Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTickets.map((t, idx) => (
                  <tr
                    key={`${t.ticketNo}-${idx}`}
                    className="hover:bg-[#E6F3F6]/40 transition-colors group"
                  >
                    <td className="py-2.5 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50">
                      {t.slNo || idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-[50px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <span className="font-mono text-[#006B81] font-bold">{t.ticketNo}</span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700 border-r border-[#E5ECF6] whitespace-nowrap">
                      {t.region}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium border-r border-[#E5ECF6] whitespace-nowrap">
                      {t.client}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-[#E5ECF6] whitespace-nowrap">
                      {t.type}
                    </td>
                    <td className="py-2.5 px-3 border-r border-[#E5ECF6] whitespace-nowrap">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-[#E5ECF6] whitespace-nowrap font-mono text-[11px]">
                      {t.escalatedOn}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 border-r border-[#E5ECF6] whitespace-nowrap font-mono text-[11px]">
                      {t.ticketRaisedDate}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-[#E5ECF6] max-w-xs truncate" title={t.description}>
                      {t.description}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 border-r border-[#E5ECF6] whitespace-nowrap">
                      {t.responsibleTeam}
                    </td>
                    {/* Current Department (Live) */}
                    <td className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap bg-[#F8FCFD]">
                      <span className="font-bold text-slate-900">{t.currentDepartment}</span>
                    </td>
                    {/* Sheet Status */}
                    <td className="py-2.5 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap">
                      {t.status}
                    </td>
                    {/* Current Status (Live) */}
                    <td className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap bg-[#F8FCFD]">
                      <StatusBadge status={t.currentStatus} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 border-r border-[#E5ECF6] whitespace-nowrap">
                      {t.module}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-[#E5ECF6] whitespace-nowrap font-mono text-[11px]">
                      {t.targetDate}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-[#E5ECF6] max-w-xs truncate" title={t.costcenterTeamRemarks}>
                      {t.costcenterTeamRemarks}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-[#E5ECF6] max-w-xs truncate" title={t.operationsTeamRemarks}>
                      {t.operationsTeamRemarks}
                    </td>
                    <td className="py-2.5 px-3 text-slate-900 font-bold whitespace-nowrap font-mono text-[11px]">
                      {t.newTargetDate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {/* 5. Upload Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Upload / Replace Escalation Excel</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Imports Wednesday &amp; Friday sheets and updates escalation registers
                </p>
              </div>
              <button
                onClick={() => setIsUploadOpen(false)}
                disabled={isProcessing}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              {uploadError && (
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-900 text-white text-xs flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#38BDF8] mt-0.5" />
                  <div className="leading-relaxed">{uploadError}</div>
                </div>
              )}

              {/* Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={e => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={e => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.[0]) {
                    setStagedFile(e.dataTransfer.files[0]);
                    setUploadError(null);
                  }
                }}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-[#006B81] bg-[#E6F3F6]/60'
                    : 'border-slate-200 hover:border-[#006B81]/60 hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  className="hidden"
                  onChange={e => {
                    if (e.target.files?.[0]) {
                      setStagedFile(e.target.files[0]);
                      setUploadError(null);
                    }
                  }}
                />
                <div className="w-14 h-14 rounded-full bg-[#E6F3F6] text-[#006B81] mx-auto flex items-center justify-center mb-3">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Drag &amp; Drop your Excel file here
                </h3>
                <p className="text-xs text-slate-400 mt-1">or click to browse (.xlsx, .xls)</p>
              </div>

              {/* Staged File Info */}
              {stagedFile && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-10 h-10 rounded-lg bg-[#E6F3F6] text-[#006B81] flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {stagedFile.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {(stagedFile.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#006B81] flex items-center gap-1 shrink-0">
                    <CheckCircle2 className="w-4 h-4" /> Ready
                  </span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setIsUploadOpen(false)}
                disabled={isProcessing}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => stagedFile && handleFileUpload(stagedFile)}
                disabled={!stagedFile || isProcessing}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-all ${
                  !stagedFile || isProcessing
                    ? 'bg-slate-300 cursor-not-allowed'
                    : 'bg-[#006B81] hover:bg-[#005567] cursor-pointer'
                }`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>Analyze &amp; Generate Report (Press Enter)</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Tickets Without Target Date / With Target Date Overdue Modal */}
      {targetModalMode !== 'none' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0 ${targetModalMode === 'overdue' ? 'bg-[#006B81]' : 'bg-slate-900'}`}>
                  {targetModalMode === 'overdue' ? <Clock className="w-5 h-5" /> : <CalendarOff className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      {targetModalMode === 'overdue' ? 'Tickets With Target Date Overdue' : 'Tickets Without Target Date'}
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#E6F3F6] text-[#006B81] border border-[#006B81]/30">
                      {activeModalTickets.length} Tickets
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {targetModalMode === 'overdue'
                      ? `${activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} escalation tickets whose Target Date (Publish Date) has crossed today`
                      : `${activeDay === 'wednesday' ? 'Wednesday' : 'Friday'} escalation tickets that currently have no target date set`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (targetModalMode === 'overdue') {
                      setFilterOnlyOverdueTargetDate(true);
                      setFilterOnlyNoTargetDate(false);
                    } else {
                      setFilterOnlyNoTargetDate(true);
                      setFilterOnlyOverdueTargetDate(false);
                    }
                    setTargetModalMode('none');
                    registerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-[#006B81] hover:bg-[#005567] transition-all cursor-pointer"
                >
                  <span>Filter in Main Table</span>
                </button>
                <button
                  onClick={() => setTargetModalMode('none')}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Search Toolbar */}
            <div className="px-6 py-3 border-b border-slate-100 bg-white flex items-center justify-between gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search by ticket no, client, module, department..."
                  value={modalSearchQuery}
                  onChange={e => setModalSearchQuery(e.target.value)}
                  className="w-full h-9 pl-10 pr-4 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-[#006B81]"
                />
              </div>

              <div className="text-xs text-slate-500 font-medium">
                Showing <strong className="text-slate-800">{filteredModalTickets.length}</strong> of{' '}
                <strong className="text-slate-800">{activeModalTickets.length}</strong> tickets
              </div>
            </div>

            {/* Modal Table Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {filteredModalTickets.length === 0 ? (
                <div className="text-center py-12">
                  {targetModalMode === 'overdue' ? (
                    <Clock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  ) : (
                    <CalendarOff className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  )}
                  <p className="text-sm font-semibold text-slate-700">
                    {activeModalTickets.length === 0
                      ? targetModalMode === 'overdue'
                        ? 'No escalation tickets have crossed their target date!'
                        : 'All tickets have committed target dates!'
                      : 'No tickets match your search query.'}
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-900 text-white font-semibold text-xs sticky top-0 z-10">
                      <tr>
                        <th className="py-2.5 px-3 border-r border-slate-800">#</th>
                        <th className="py-2.5 px-3 border-r border-slate-800">Ticket No</th>
                        <th className="py-2.5 px-3 border-r border-slate-800">Client</th>
                        <th className="py-2.5 px-3 border-r border-slate-800">Priority</th>
                        {targetModalMode === 'overdue' && (
                          <>
                            <th className="py-2.5 px-3 border-r border-slate-800">Target Date</th>
                            <th className="py-2.5 px-3 border-r border-slate-800">Overdue By</th>
                          </>
                        )}
                        <th className="py-2.5 px-3 border-r border-slate-800">Escalated On</th>
                        <th className="py-2.5 px-3 border-r border-slate-800">Department</th>
                        <th className="py-2.5 px-3 border-r border-slate-800">Current Status</th>
                        <th className="py-2.5 px-3 border-r border-slate-800">Module</th>
                        <th className="py-2.5 px-3 min-w-[200px]">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredModalTickets.map((t, idx) => (
                        <tr key={`${t.ticketNo}-${idx}`} className="hover:bg-[#E6F3F6]/40 transition-colors">
                          <td className="py-2.5 px-3 text-slate-400 font-medium border-r border-slate-100">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[#006B81] border-r border-slate-100 whitespace-nowrap">
                            {t.ticketNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 font-semibold border-r border-slate-100 whitespace-nowrap">
                            {t.client}
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-100 whitespace-nowrap">
                            <PriorityBadge priority={t.priority} />
                          </td>
                          {targetModalMode === 'overdue' && (
                            <>
                              <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-slate-900 border-r border-slate-100 whitespace-nowrap">
                                {t.targetDate}
                              </td>
                              <td className="py-2.5 px-3 border-r border-slate-100 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-900 text-white">
                                  {getTargetDateOverdueDays(t)}d
                                </span>
                              </td>
                            </>
                          )}
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 border-r border-slate-100 whitespace-nowrap">
                            {t.escalatedOn}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-700 border-r border-slate-100 whitespace-nowrap">
                            {t.currentDepartment}
                          </td>
                          <td className="py-2.5 px-3 border-r border-slate-100 whitespace-nowrap">
                            <StatusBadge status={t.currentStatus} />
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 border-r border-slate-100 whitespace-nowrap">
                            {t.module}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 max-w-sm truncate" title={t.description}>
                            {t.description}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs text-slate-500">
                {targetModalMode === 'overdue'
                  ? 'Tickets with Publish Date earlier than today.'
                  : 'You can commit target dates for these tickets in the Target Date Management page.'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (targetModalMode === 'overdue') {
                      setFilterOnlyOverdueTargetDate(true);
                      setFilterOnlyNoTargetDate(false);
                    } else {
                      setFilterOnlyNoTargetDate(true);
                      setFilterOnlyOverdueTargetDate(false);
                    }
                    setTargetModalMode('none');
                    registerSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#006B81] hover:bg-[#005567] transition-all cursor-pointer"
                >
                  Filter in Main Table
                </button>
                <button
                  onClick={() => setTargetModalMode('none')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
