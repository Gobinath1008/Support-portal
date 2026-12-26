import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  Ticket,
  FileMeta,
  AgingBucket,
  FilterState,
  PageId,
} from '../types/ticket';
import { EscalationTicket, EscalationFileMeta } from '../types/escalation';
import { parseExcelFile, parseDateToMidnight, formatDateToYMD } from '../utils/excelParser';
import { isExcludedStatus } from '../utils/statusUtils';
import { uploadPortalJson, fetchPortalManifest, fetchPortalJson } from '../utils/cloudSync';
import { loadTempSolRegistry, saveTempSolRegistryFromCloud, type TempSolRegistryData } from '../utils/tempSolRegistry';
import { loadTempSolData, saveTempSolData, type TempSolData } from '../utils/tempSolAnalysis';
import { loadSupportTatData, saveSupportTatData, type SupportTatData } from '../utils/supportTat';
import { loadReopenData, saveReopenData, type ReopenData } from '../utils/reopenSheet';
import { loadTargetDates, saveTargetDatesFromCloud, type StoredTargetDates } from '../utils/targetDateSheet';
import { loadEscalationData, saveEscalationData } from '../utils/escalationParser';
import {
  computeDashboardKpis,
  computeDepartmentMetrics,
  DashboardKpis,
  DepartmentMetric,
} from '../utils/ticketMetrics';

export const INITIAL_FILTERS: FilterState = {
  search: '',
  priority: 'ALL',
  department: 'ALL',
  assignedDepartment: 'ALL',
  client: 'ALL',
  module: 'ALL',
  status: 'ALL',
  ticketStatus: 'ALL',
  supportResource: 'ALL',
  fromDate: '',
  toDate: '',
};

const IDB_NAME = 'it_portal_all_tickets_db';
const IDB_STORE = 'cache';

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveAllSupportTicketsIDB(list: Ticket[]): Promise<void> {
  try {
    const db = await openIDB();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      list.map(t => ({ ...t, raisedDate: t.raisedDate ? formatDateToYMD(t.raisedDate) : null })),
      'allSupportTickets'
    );
  } catch (err) {
    console.warn('IndexedDB save failed', err);
  }
}

async function loadAllSupportTicketsIDB(): Promise<Ticket[]> {
  try {
    const db = await openIDB();
    return await new Promise(resolve => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get('allSupportTickets');
      req.onsuccess = () => {
        const arr = (req.result || []) as Array<Omit<Ticket, 'raisedDate'> & { raisedDate: string | null }>;
        resolve(arr.map(t => ({ ...t, raisedDate: t.raisedDate ? parseDateToMidnight(t.raisedDate) : null })));
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

const SESSION_STORAGE_KEY = 'it_portal_session_cache_v2';
const TARGET_DATES_PERSIST_KEY = 'it_portal_target_dates_freeze_v1';
const PORTAL_FILTERS_KEY = 'it_portal_filters_v1';

function loadPortalFilters(): FilterState {
  try {
    const raw = localStorage.getItem(PORTAL_FILTERS_KEY);
    if (!raw) return INITIAL_FILTERS;
    return { ...INITIAL_FILTERS, ...JSON.parse(raw) };
  } catch {
    return INITIAL_FILTERS;
  }
}

interface StoredSessionData {
  tickets: Array<Omit<Ticket, 'raisedDate' | 'priorityDate' | 'publishDate' | 'devTargetDate' | 'devRevisedDate' | 'qaTargetDate' | 'qaRevisedDate' | 'dev1TargetDate' | 'dev1RevisedDate' | 'dev2TargetDate' | 'dev2RevisedDate' | 'qa1TargetDate' | 'qa1RevisedDate' | 'qa2TargetDate' | 'qa2RevisedDate'> & {
    raisedDate: string | null;
    priorityDate?: string | null;
    publishDate?: string | null;
    devTargetDate: string | null;
    devRevisedDate: string | null;
    qaTargetDate: string | null;
    qaRevisedDate: string | null;
    dev1TargetDate: string | null;
    dev1RevisedDate: string | null;
    dev2TargetDate: string | null;
    dev2RevisedDate: string | null;
    qa1TargetDate: string | null;
    qa1RevisedDate: string | null;
    qa2TargetDate: string | null;
    qa2RevisedDate: string | null;
  }>;
  rawHeaders: string[];
  fileMeta: (Omit<FileMeta, 'uploadedAt'> & { uploadedAt: string }) | null;
  warnings: string[];
  activePage?: PageId;
  dailyReportTickets?: StoredSessionData['tickets'];
  ticketsDetailsAll?: StoredSessionData['tickets'];
}

// Persistent Target Dates Store (Preserves freezes & history across all re-uploads)
export type TargetDatesMap = Record<string, {
  dev1TargetDate: string | null;
  dev1RevisedDate: string | null;
  dev2TargetDate: string | null;
  dev2RevisedDate: string | null;
  qa1TargetDate: string | null;
  qa1RevisedDate: string | null;
  qa2TargetDate: string | null;
  qa2RevisedDate: string | null;
  frozenFields: Record<string, boolean>;
  frozenBy: Record<string, string>;
  history: Array<{
    id: string;
    field: string;
    fieldLabel: string;
    oldValue: string | null;
    newValue: string | null;
    updatedBy: string;
    team: 'Dev' | 'QA' | 'Support' | 'Admin';
    timestamp: string;
  }>;
}>;

function loadPersistentTargetDates(): TargetDatesMap {
  try {
    const raw = localStorage.getItem(TARGET_DATES_PERSIST_KEY);
    if (!raw) return {};
    const map: TargetDatesMap = JSON.parse(raw);
    let changed = false;

    // Auto-heal legacy history entries that suffered from UTC toISOString() 1-day offset
    Object.keys(map).forEach(ticketNo => {
      const item = map[ticketNo];
      if (item && Array.isArray(item.history)) {
        item.history.forEach(entry => {
          if (entry.field && item[entry.field as keyof typeof item]) {
            const currentStr = item[entry.field as keyof typeof item];
            if (typeof currentStr === 'string' && entry.newValue) {
              const parsedCurrent = parseDateToMidnight(currentStr);
              const parsedNew = parseDateToMidnight(entry.newValue);
              if (parsedCurrent && parsedNew) {
                const diff = Math.round((parsedCurrent.getTime() - parsedNew.getTime()) / 86400000);
                if (diff === 1) {
                  entry.newValue = currentStr;
                  if (entry.oldValue) {
                    const parsedOld = parseDateToMidnight(entry.oldValue);
                    if (parsedOld) {
                      parsedOld.setDate(parsedOld.getDate() + 1);
                      entry.oldValue = formatDateToYMD(parsedOld);
                    }
                  }
                  changed = true;
                }
              }
            }
          }
        });
      }
    });

    if (changed) {
      savePersistentTargetDates(map);
    }
    return map;
  } catch {
    return {};
  }
}

function savePersistentTargetDates(map: TargetDatesMap): void {
  try {
    localStorage.setItem(TARGET_DATES_PERSIST_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Could not save target dates to localStorage', err);
  }
}

function reviveStoredSession(data: StoredSessionData): {
  tickets: Ticket[];
  dailyReportTickets: Ticket[];
  ticketsDetailsAll: Ticket[];
  rawHeaders: string[];
  fileMeta: FileMeta | null;
  warnings: string[];
  activePage: PageId;
} {
  const targetDatesMap = loadPersistentTargetDates();

  const revivedTickets: Ticket[] = (data.tickets || [])
    .filter(t => !isExcludedStatus(t.status))
    .map(t => {
      const savedMeta = targetDatesMap[t.ticketNo];
      const parsedRaised = t.raisedDate ? parseDateToMidnight(t.raisedDate) : null;
      const refYear = parsedRaised ? parsedRaised.getFullYear() : undefined;
      const dev1Target = t.dev1TargetDate ? parseDateToMidnight(t.dev1TargetDate, refYear) : null;
      const dev1Rev = t.dev1RevisedDate ? parseDateToMidnight(t.dev1RevisedDate, refYear) : null;
      const dev2Target = t.dev2TargetDate ? parseDateToMidnight(t.dev2TargetDate, refYear) : null;
      const dev2Rev = t.dev2RevisedDate ? parseDateToMidnight(t.dev2RevisedDate, refYear) : null;
      const qa1Target = t.qa1TargetDate ? parseDateToMidnight(t.qa1TargetDate, refYear) : null;
      const qa1Rev = t.qa1RevisedDate ? parseDateToMidnight(t.qa1RevisedDate, refYear) : null;
      const qa2Target = t.qa2TargetDate ? parseDateToMidnight(t.qa2TargetDate, refYear) : null;
      const qa2Rev = t.qa2RevisedDate ? parseDateToMidnight(t.qa2RevisedDate, refYear) : null;

      return {
        ...t,
        raisedDate: parsedRaised,
        priorityDate: t.priorityDate ? parseDateToMidnight(t.priorityDate, refYear) : null,
        publishDate: t.publishDate ? parseDateToMidnight(t.publishDate, refYear) : null,
        devTargetDate: dev1Target,
        devRevisedDate: dev1Rev,
        qaTargetDate: qa1Target,
        qaRevisedDate: qa1Rev,
        dev1TargetDate: dev1Target,
        dev1RevisedDate: dev1Rev,
        dev2TargetDate: dev2Target,
        dev2RevisedDate: dev2Rev,
        qa1TargetDate: qa1Target,
        qa1RevisedDate: qa1Rev,
        qa2TargetDate: qa2Target,
        qa2RevisedDate: qa2Rev,
        targetDatesMeta: savedMeta ? {
          dev1TargetDate: dev1Target,
          dev1RevisedDate: dev1Rev,
          dev2TargetDate: dev2Target,
          dev2RevisedDate: dev2Rev,
          qa1TargetDate: qa1Target,
          qa1RevisedDate: qa1Rev,
          qa2TargetDate: qa2Target,
          qa2RevisedDate: qa2Rev,
          frozenFields: savedMeta.frozenFields || {},
          frozenBy: savedMeta.frozenBy || {},
          history: savedMeta.history || [],
        } : undefined,
      };
    });

  const revivedMeta: FileMeta | null = data.fileMeta
    ? {
        ...data.fileMeta,
        uploadedAt: new Date(data.fileMeta.uploadedAt),
      }
    : null;

  const reviveLightweightList = (list: StoredSessionData['tickets'] | undefined): Ticket[] =>
    (list || []).map(t => ({
      ...t,
      raisedDate: t.raisedDate ? parseDateToMidnight(t.raisedDate) : null,
      priorityDate: t.priorityDate ? parseDateToMidnight(t.priorityDate) : null,
      publishDate: t.publishDate ? parseDateToMidnight(t.publishDate) : null,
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
    }));

  return {
    tickets: revivedTickets,
    dailyReportTickets: reviveLightweightList(data.dailyReportTickets),
    ticketsDetailsAll: reviveLightweightList(data.ticketsDetailsAll),
    rawHeaders: data.rawHeaders || [],
    fileMeta: revivedMeta,
    warnings: data.warnings || [],
    activePage: data.activePage || 'dashboard',
  };
}

function loadSessionCache(): {
  tickets: Ticket[];
  dailyReportTickets: Ticket[];
  ticketsDetailsAll: Ticket[];
  rawHeaders: string[];
  fileMeta: FileMeta | null;
  warnings: string[];
  activePage: PageId;
} {
  try {
    // Check localStorage first so data never deletes on browser close, refresh, or tab close
    const raw = localStorage.getItem(SESSION_STORAGE_KEY) || sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return { tickets: [], dailyReportTickets: [], ticketsDetailsAll: [], rawHeaders: [], fileMeta: null, warnings: [], activePage: 'dashboard' };
    }
    const data: StoredSessionData = JSON.parse(raw);
    return reviveStoredSession(data);
  } catch {
    return { tickets: [], dailyReportTickets: [], ticketsDetailsAll: [], rawHeaders: [], fileMeta: null, warnings: [], activePage: 'dashboard' };
  }
}

function buildSerializableSession(data: {
  tickets: Ticket[];
  dailyReportTickets: Ticket[];
  ticketsDetailsAll: Ticket[];
  rawHeaders: string[];
  fileMeta: FileMeta | null;
  warnings: string[];
  activePage: PageId;
}): StoredSessionData {
  const serializeLight = (list: Ticket[]) =>
    list.map(t => ({
      ...t,
      rawRow: {},
      raisedDate: t.raisedDate ? formatDateToYMD(t.raisedDate) : null,
      priorityDate: t.priorityDate ? formatDateToYMD(t.priorityDate) : null,
      publishDate: t.publishDate ? formatDateToYMD(t.publishDate) : null,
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
    }));

  return {
    tickets: data.tickets.map(t => ({
      ...t,
      raisedDate: t.raisedDate ? formatDateToYMD(t.raisedDate) : null,
      priorityDate: t.priorityDate ? formatDateToYMD(t.priorityDate) : null,
      publishDate: t.publishDate ? formatDateToYMD(t.publishDate) : null,
      devTargetDate: t.devTargetDate ? formatDateToYMD(t.devTargetDate) : null,
      devRevisedDate: t.devRevisedDate ? formatDateToYMD(t.devRevisedDate) : null,
      qaTargetDate: t.qaTargetDate ? formatDateToYMD(t.qaTargetDate) : null,
      qaRevisedDate: t.qaRevisedDate ? formatDateToYMD(t.qaRevisedDate) : null,
      dev1TargetDate: t.dev1TargetDate ? formatDateToYMD(t.dev1TargetDate) : null,
      dev1RevisedDate: t.dev1RevisedDate ? formatDateToYMD(t.dev1RevisedDate) : null,
      dev2TargetDate: t.dev2TargetDate ? formatDateToYMD(t.dev2TargetDate) : null,
      dev2RevisedDate: t.dev2RevisedDate ? formatDateToYMD(t.dev2RevisedDate) : null,
      qa1TargetDate: t.qa1TargetDate ? formatDateToYMD(t.qa1TargetDate) : null,
      qa1RevisedDate: t.qa1RevisedDate ? formatDateToYMD(t.qa1RevisedDate) : null,
      qa2TargetDate: t.qa2TargetDate ? formatDateToYMD(t.qa2TargetDate) : null,
      qa2RevisedDate: t.qa2RevisedDate ? formatDateToYMD(t.qa2RevisedDate) : null,
    })),
    dailyReportTickets: serializeLight(data.dailyReportTickets),
    ticketsDetailsAll: serializeLight(data.ticketsDetailsAll),
    rawHeaders: data.rawHeaders,
    fileMeta: data.fileMeta
      ? {
          ...data.fileMeta,
          uploadedAt: data.fileMeta.uploadedAt.toISOString(),
        }
      : null,
    warnings: data.warnings,
    activePage: data.activePage,
  };
}

function saveSessionCache(data: {
  tickets: Ticket[];
  dailyReportTickets: Ticket[];
  ticketsDetailsAll: Ticket[];
  rawHeaders: string[];
  fileMeta: FileMeta | null;
  warnings: string[];
  activePage: PageId;
}): StoredSessionData | null {
  try {
    if (data.tickets.length === 0) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    const serializable = buildSerializableSession(data);
    const serialized = JSON.stringify(serializable);
    // Persist to both localStorage and sessionStorage
    localStorage.setItem(SESSION_STORAGE_KEY, serialized);
    sessionStorage.setItem(SESSION_STORAGE_KEY, serialized);
    return serializable;
  } catch (err) {
    console.warn('Could not cache session', err);
    return null;
  }
}

interface TicketContextValue {
  // Data
  tickets: Ticket[];
  dailyReportTickets: Ticket[];
  allSupportTickets: Ticket[];
  ticketsDetailsAll: Ticket[];
  rawHeaders: string[];
  fileMeta: FileMeta | null;
  warnings: string[];
  
  // Navigation
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  /** Top-level navigation (sidebar): clears back history so no Back button */
  openRootPage: (page: PageId) => void;
  goBack: () => void;
  canGoBack: boolean;
  previousPage: PageId | null;

  // Filters (Global across pages, with reset on upload)
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;

  // Modals & Drawers
  selectedTicket: Ticket | null;
  setSelectedTicket: (ticket: Ticket | null) => void;
  selectedAgingBucket: AgingBucket | null;
  setSelectedAgingBucket: (bucket: AgingBucket | null) => void;
  isUploadModalOpen: boolean;
  setIsUploadModalOpen: (open: boolean) => void;

  // Toasts
  toastMessage: string | null;
  setToastMessage: (msg: string | null) => void;
  dismissWarning: (index: number) => void;

  // Actions
  loadNewFile: (file: File) => Promise<{ success: boolean; error?: string }>;
  clearAllData: () => void;
  updateTicketTargetDate: (
    ticketNo: string,
    field: 'dev1TargetDate' | 'dev1RevisedDate' | 'dev2TargetDate' | 'dev2RevisedDate' | 'qa1TargetDate' | 'qa1RevisedDate' | 'qa2TargetDate' | 'qa2RevisedDate',
    newDate: Date | null,
    user: string,
    team: 'Dev' | 'QA' | 'Support' | 'Admin',
    freeze: boolean
  ) => void;
  unlockTicketField: (
    ticketNo: string,
    field: string,
    user: string
  ) => boolean;

  // Derived Metrics (Memoized for performance)
  dashboardKpis: DashboardKpis;
  departmentMetrics: DepartmentMetric[];
}

const TicketContext = createContext<TicketContextValue | undefined>(undefined);

export const TicketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Session-scoped cache (survives page refresh; cleared when tab/browser closes)
  const [cachedSession] = useState(() => loadSessionCache());

  const [tickets, setTickets] = useState<Ticket[]>(cachedSession.tickets);
  const [dailyReportTickets, setDailyReportTickets] = useState<Ticket[]>(cachedSession.dailyReportTickets);
  const [ticketsDetailsAll, setTicketsDetailsAll] = useState<Ticket[]>(cachedSession.ticketsDetailsAll);
  const [allSupportTickets, setAllSupportTickets] = useState<Ticket[]>([]);
  const [rawHeaders, setRawHeaders] = useState<string[]>(cachedSession.rawHeaders);

  useEffect(() => {
    loadAllSupportTicketsIDB().then(loaded => {
      if (loaded.length > 0) setAllSupportTickets(loaded);
    });
  }, []);
  const [fileMeta, setFileMeta] = useState<FileMeta | null>(cachedSession.fileMeta);
  const [warnings, setWarnings] = useState<string[]>(cachedSession.warnings);

  const [activePage, setActivePageInternal] = useState<PageId>('dashboard');
  const [pageHistory, setPageHistory] = useState<PageId[]>(['dashboard']);

  const setActivePage = useCallback((page: PageId) => {
    setActivePageInternal(page);
    setPageHistory(prev => (prev[prev.length - 1] === page ? prev : [...prev, page]));
  }, []);

  const openRootPage = useCallback((page: PageId) => {
    setActivePageInternal(page);
    setPageHistory([page]);
  }, []);

  const goBack = useCallback(() => {
    setPageHistory(prev => {
      if (prev.length <= 1) {
        setActivePageInternal('dashboard');
        return ['dashboard'];
      }
      const newHistory = prev.slice(0, -1);
      const targetPage = newHistory[newHistory.length - 1] || 'dashboard';
      setActivePageInternal(targetPage);
      return newHistory;
    });
  }, []);

  // Back only after drilling into a page from a box/div (history depth > 1)
  const canGoBack = pageHistory.length > 1;
  const previousPage: PageId | null = canGoBack ? pageHistory[pageHistory.length - 2] : null;
  const [filters, setFilters] = useState<FilterState>(() => loadPortalFilters());

  // Persist user's filters locally in browser localStorage only (not synced to cloud)
  useEffect(() => {
    try {
      localStorage.setItem(PORTAL_FILTERS_KEY, JSON.stringify(filters));
    } catch (err) {
      console.warn('Could not persist filters', err);
    }
  }, [filters]);

  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [selectedAgingBucket, setSelectedAgingBucketState] = useState<AgingBucket | null>(null);
  // Opening a bucket/box drill-down navigates to the Ticket List page (no popup)
  const setSelectedAgingBucket = useCallback((bucket: AgingBucket | null) => {
    setSelectedAgingBucketState(bucket);
    if (bucket) setActivePage('ticket-list');
  }, [setActivePage]);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const shouldSyncMainToCloudRef = useRef<boolean>(false);

  // Hydrate shared data from Vercel Blob on mount so all users see the latest uploaded sheets
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const files = await fetchPortalManifest();
      if (!files || cancelled) return;

      const localUploadedMs = cachedSession.fileMeta?.uploadedAt
        ? new Date(cachedSession.fileMeta.uploadedAt).getTime()
        : 0;

      const mainEntry = files['portal/main-session.json'];
      if (mainEntry && (cachedSession.tickets.length === 0 || new Date(mainEntry.uploadedAt).getTime() > localUploadedMs)) {
        const cloudSession = await fetchPortalJson<StoredSessionData>(mainEntry.url);
        if (cloudSession && !cancelled) {
          const revived = reviveStoredSession(cloudSession);
          setTickets(revived.tickets);
          setDailyReportTickets(revived.dailyReportTickets);
          setTicketsDetailsAll(revived.ticketsDetailsAll);
          setRawHeaders(revived.rawHeaders);
          setFileMeta(revived.fileMeta);
          setWarnings(revived.warnings);
        }
      }

      const supEntry = files['portal/all-support.json'];
      if (supEntry) {
        const localSup = await loadAllSupportTicketsIDB();
        if (localSup.length === 0 || new Date(supEntry.uploadedAt).getTime() > localUploadedMs) {
          const cloudSup = await fetchPortalJson<StoredSessionData['tickets']>(supEntry.url);
          if (cloudSup && !cancelled) {
            const revivedSup: Ticket[] = cloudSup.map(t => ({
              ...t,
              raisedDate: t.raisedDate ? parseDateToMidnight(t.raisedDate) : null,
              priorityDate: t.priorityDate ? parseDateToMidnight(t.priorityDate) : null,
              publishDate: t.publishDate ? parseDateToMidnight(t.publishDate) : null,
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
            }));
            setAllSupportTickets(revivedSup);
            saveAllSupportTicketsIDB(revivedSup);
          }
        }
      }

      // Client-wise Temp Sol Registry (from the As on Date sheet) - pull when missing or newer in cloud
      const regEntry = files['portal/temp-sol-registry.json'];
      if (!regEntry) {
        // Cloud has no registry yet: if this browser has it (uploaded earlier), share it so other laptops get it
        const localReg = loadTempSolRegistry();
        if (localReg && localReg.rows.length > 0) void uploadPortalJson('portal/temp-sol-registry.json', localReg);
      } else {
        const localReg = loadTempSolRegistry();
        const localRegMs = localReg?.updatedAt ? new Date(localReg.updatedAt).getTime() : 0;
        if (!localReg || localReg.rows.length === 0 || new Date(regEntry.uploadedAt).getTime() > localRegMs) {
          const cloudReg = await fetchPortalJson<TempSolRegistryData>(regEntry.url);
          if (cloudReg && !cancelled) saveTempSolRegistryFromCloud(cloudReg);
        }
      }

      // Reopen Sheet - pull when missing or newer in cloud
      const reopenEntry = files['portal/reopen-status.json'];
      if (reopenEntry) {
        const localReopen = loadReopenData();
        if (!localReopen || new Date(reopenEntry.uploadedAt).getTime() > new Date(localReopen.updatedAt).getTime()) {
          const cloudReopen = await fetchPortalJson<ReopenData>(reopenEntry.url);
          if (cloudReopen && !cancelled) saveReopenData(cloudReopen, false);
        }
      }

      // Temp Sol Analysis - pull when missing or newer in cloud
      const tempSolEntry = files['portal/temp-sol-analysis.json'];
      if (tempSolEntry) {
        const localTempSol = loadTempSolData();
        if (!localTempSol || new Date(tempSolEntry.uploadedAt).getTime() > new Date(localTempSol.updatedAt).getTime()) {
          const cloudTempSol = await fetchPortalJson<TempSolData>(tempSolEntry.url);
          if (cloudTempSol && !cancelled) saveTempSolData(cloudTempSol, false);
        }
      }

      // Support Live Stoppage TAT - pull when missing or newer in cloud
      const supportTatEntry = files['portal/support-tat.json'];
      if (supportTatEntry) {
        const localTat = loadSupportTatData();
        if (!localTat || new Date(supportTatEntry.uploadedAt).getTime() > new Date(localTat.updatedAt).getTime()) {
          const cloudTat = await fetchPortalJson<SupportTatData>(supportTatEntry.url);
          if (cloudTat && !cancelled) saveSupportTatData(cloudTat, false);
        }
      }

      // As on Date Sheet of Target Date Management - pull when missing or newer in cloud
      const targetEntry = files['portal/target-dates.json'];
      if (targetEntry) {
        const localTarget = loadTargetDates();
        if (!localTarget || new Date(targetEntry.uploadedAt).getTime() > localTarget.meta.uploadedAt.getTime()) {
          const cloudTarget = await fetchPortalJson<StoredTargetDates>(targetEntry.url);
          if (cloudTarget && !cancelled) saveTargetDatesFromCloud(cloudTarget);
        }
      }

      for (const [day, path] of [
        ['wednesday', 'portal/escalation-wednesday.json'],
        ['friday', 'portal/escalation-friday.json'],
      ] as const) {
        const escEntry = files[path];
        if (!escEntry) continue;
        const localEsc = loadEscalationData(day);
        if (localEsc.tickets.length === 0 || !localEsc.meta) {
          const cloudEsc = await fetchPortalJson<{ tickets: EscalationTicket[]; meta: EscalationFileMeta | null }>(escEntry.url);
          if (cloudEsc && !cancelled) {
            saveEscalationData(day, cloudEsc.tickets || [], cloudEsc.meta || null);
            window.dispatchEvent(new CustomEvent('escalation-data-updated'));
          }
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync to localStorage & optionally push updated main session to Vercel Blob
  useEffect(() => {
    const serializable = saveSessionCache({
      tickets,
      dailyReportTickets,
      ticketsDetailsAll,
      rawHeaders,
      fileMeta,
      warnings,
      activePage,
    });
    if (shouldSyncMainToCloudRef.current && serializable && tickets.length > 0) {
      shouldSyncMainToCloudRef.current = false;
      setTimeout(() => {
        uploadPortalJson('portal/main-session.json', serializable);
      }, 50);
    }
  }, [tickets, dailyReportTickets, ticketsDetailsAll, rawHeaders, fileMeta, warnings, activePage]);

  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  const dismissWarning = useCallback((index: number) => {
    setWarnings(prev => prev.filter((_, i) => i !== index));
  }, []);

  const clearAllData = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    setTickets([]);
    setRawHeaders([]);
    setFileMeta(null);
    setWarnings([]);
    setSelectedTicket(null);
    setSelectedAgingBucket(null);
    setIsUploadModalOpen(false);
    resetFilters();
    setActivePage('dashboard');
  }, [resetFilters]);

  // Smart Incremental Merge & Preservation on Re-upload:
  // If a ticket already exists, ONLY update 'status' and 'supActionTakenTime / action'.
  // All target dates, freeze locks, and audit history are strictly preserved!
  const loadNewFile = useCallback(
    async (file: File): Promise<{ success: boolean; error?: string }> => {
      try {
        const result = await parseExcelFile(file);

        if (!result.isValid) {
          return { success: false, error: result.error || 'Failed to parse file.' };
        }

        // Handle standalone exported 'Audit Log' Excel workbook
        if (result.isAuditLogOnly && result.auditEntries) {
          const auditByTicket = new Map<string, typeof result.auditEntries>();
          result.auditEntries.forEach(entry => {
            const key = entry.ticketNo.toLowerCase().trim();
            const arr = auditByTicket.get(key) || [];
            arr.push(entry);
            auditByTicket.set(key, arr);
          });

          setTickets(prevTickets => {
            const targetDatesMap = loadPersistentTargetDates();
            const updated = prevTickets.map(t => {
              const entries = auditByTicket.get(t.ticketNo.toLowerCase().trim());
              if (!entries || entries.length === 0) return t;

              const updatedTicket: Ticket = { ...t };
              const existingMeta = t.targetDatesMeta || {
                dev1TargetDate: t.dev1TargetDate,
                dev1RevisedDate: t.dev1RevisedDate,
                dev2TargetDate: t.dev2TargetDate,
                dev2RevisedDate: t.dev2RevisedDate,
                qa1TargetDate: t.qa1TargetDate,
                qa1RevisedDate: t.qa1RevisedDate,
                qa2TargetDate: t.qa2TargetDate,
                qa2RevisedDate: t.qa2RevisedDate,
                frozenFields: {},
                frozenBy: {},
                history: [],
              };

              const mergedHistory = [...existingMeta.history];
              const seenIds = new Set(mergedHistory.map(h => h.id));
              const frozenFields = { ...existingMeta.frozenFields };
              const frozenBy = { ...existingMeta.frozenBy };

              // Apply entries in chronological order (oldest -> newest) or preserve latest
              [...entries].reverse().forEach(entry => {
                if (entry.newValue) {
                  const parsed = parseDateToMidnight(entry.newValue);
                  if (parsed && entry.field in updatedTicket) {
                    (updatedTicket as any)[entry.field] = parsed;
                    if (entry.field === 'dev1TargetDate') updatedTicket.devTargetDate = parsed;
                    if (entry.field === 'dev1RevisedDate') updatedTicket.devRevisedDate = parsed;
                    if (entry.field === 'qa1TargetDate') updatedTicket.qaTargetDate = parsed;
                    if (entry.field === 'qa1RevisedDate') updatedTicket.qaRevisedDate = parsed;
                  }
                  frozenFields[entry.field] = true;
                  frozenBy[entry.field] = `${entry.updatedBy} (${entry.team})`;
                }
              });

              entries.forEach(entry => {
                if (!seenIds.has(entry.id)) {
                  mergedHistory.push({
                    id: entry.id,
                    field: entry.field,
                    fieldLabel: entry.fieldLabel,
                    oldValue: entry.oldValue,
                    newValue: entry.newValue,
                    updatedBy: entry.updatedBy,
                    team: entry.team,
                    timestamp: entry.timestamp,
                  });
                  seenIds.add(entry.id);
                }
              });

              updatedTicket.targetDatesMeta = {
                dev1TargetDate: updatedTicket.dev1TargetDate,
                dev1RevisedDate: updatedTicket.dev1RevisedDate,
                dev2TargetDate: updatedTicket.dev2TargetDate,
                dev2RevisedDate: updatedTicket.dev2RevisedDate,
                qa1TargetDate: updatedTicket.qa1TargetDate,
                qa1RevisedDate: updatedTicket.qa1RevisedDate,
                qa2TargetDate: updatedTicket.qa2TargetDate,
                qa2RevisedDate: updatedTicket.qa2RevisedDate,
                frozenFields,
                frozenBy,
                history: mergedHistory,
              };

              targetDatesMap[t.ticketNo] = {
                dev1TargetDate: formatDateToYMD(updatedTicket.dev1TargetDate) || null,
                dev1RevisedDate: formatDateToYMD(updatedTicket.dev1RevisedDate) || null,
                dev2TargetDate: formatDateToYMD(updatedTicket.dev2TargetDate) || null,
                dev2RevisedDate: formatDateToYMD(updatedTicket.dev2RevisedDate) || null,
                qa1TargetDate: formatDateToYMD(updatedTicket.qa1TargetDate) || null,
                qa1RevisedDate: formatDateToYMD(updatedTicket.qa1RevisedDate) || null,
                qa2TargetDate: formatDateToYMD(updatedTicket.qa2TargetDate) || null,
                qa2RevisedDate: formatDateToYMD(updatedTicket.qa2RevisedDate) || null,
                frozenFields,
                frozenBy,
                history: mergedHistory,
              };

              return updatedTicket;
            });

            savePersistentTargetDates(targetDatesMap);
            return updated;
          });

          setIsUploadModalOpen(false);
          setToastMessage(`Restored ${result.auditEntries.length} audit log entries from ${file.name}`);
          return { success: true };
        }

        const targetDatesMap = loadPersistentTargetDates();

        setTickets(prevTickets => {
          const oldTicketMap = new Map<string, Ticket>();
          prevTickets.forEach(t => oldTicketMap.set(t.ticketNo.toLowerCase().trim(), t));

          // 1. Process all incoming tickets from the uploaded sheet
          const incomingValidTickets = result.tickets.filter(newTicket => !isExcludedStatus(newTicket.status));
          const updatedOrNewTickets = incomingValidTickets.map(newTicket => {
            const existing = oldTicketMap.get(newTicket.ticketNo.toLowerCase().trim());

            if (existing) {
              // If master Tickets Details sheet is uploaded, ALWAYS use the fresh Target Dates from the uploaded Excel sheet
              if (result.hasTicketsDetails) {
                return newTicket;
              }

              // Standalone Support Analysis upload: Update ONLY status, action (supActionTakenTime), and live stoppage
              return {
                ...existing,
                status: newTicket.status,
                supActionTakenTime: newTicket.supActionTakenTime || existing.supActionTakenTime,
                liveStoppage: newTicket.liveStoppage,
                isLiveStoppage: newTicket.isLiveStoppage,
                rawRow: {
                  ...existing.rawRow,
                  'Ticket Status': newTicket.status,
                  'Sup Action Taken Time': newTicket.supActionTakenTime || existing.rawRow['Sup Action Taken Time'],
                },
              };
            }

            return newTicket;
          });

          // 2. If uploading a standalone Support Analysis sheet (no Tickets Details tab),
          // RETAIN existing tickets that were NOT in today's sheet.
          // If uploading a Master Tickets Details sheet, replace with the authoritative sheet list.
          if (result.hasTicketsDetails) {
            return updatedOrNewTickets;
          }

          const incomingTicketNos = new Set(incomingValidTickets.map(t => t.ticketNo.toLowerCase().trim()));
          const excludedTicketNosSet = new Set((result.excludedTicketNos || []).map(n => n.toLowerCase().trim()));
          const retainedOldTickets = prevTickets.filter(oldTicket => {
            const key = oldTicket.ticketNo.toLowerCase().trim();
            return !incomingTicketNos.has(key) && !excludedTicketNosSet.has(key) && !isExcludedStatus(oldTicket.status);
          });

          return [...updatedOrNewTickets, ...retainedOldTickets];
        });

        setDailyReportTickets(result.dailyReportTickets || []);
        setTicketsDetailsAll(result.ticketsDetailsAll || []);
        const allSup = result.allSupportTickets || [];
        setAllSupportTickets(allSup);
        saveAllSupportTicketsIDB(allSup);
        setRawHeaders(result.rawHeaders);
        setFileMeta(result.fileMeta || null);
        setWarnings(result.warnings);
        shouldSyncMainToCloudRef.current = true;

        // Upload Support Analysis master list to Vercel Blob in background
        if (allSup.length > 0) {
          setTimeout(() => {
            const lightSup = allSup.map(t => ({
              ...t,
              rawRow: {},
              raisedDate: t.raisedDate ? formatDateToYMD(t.raisedDate) : null,
              priorityDate: t.priorityDate ? formatDateToYMD(t.priorityDate) : null,
              publishDate: t.publishDate ? formatDateToYMD(t.publishDate) : null,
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
            }));
            uploadPortalJson('portal/all-support.json', lightSup);
          }, 150);
        }

        // Keep user's local filters intact across uploads until changed/reset

        // Close any open drawers or modals
        setSelectedTicket(null);
        setSelectedAgingBucket(null);
        setIsUploadModalOpen(false);

        // Set active page to Dashboard
        setActivePage('dashboard');

        // Show toast
        const recordStr = result.tickets.length.toLocaleString();
        setToastMessage(`Loaded ${recordStr} records from ${file.name}`);

        return { success: true };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'An error occurred during parsing.';
        return { success: false, error: msg };
      }
    },
    [tickets.length]
  );

  // Update a target date milestone, freeze it, and append to audit history
  const updateTicketTargetDate = useCallback(
    (
      ticketNo: string,
      field: 'dev1TargetDate' | 'dev1RevisedDate' | 'dev2TargetDate' | 'dev2RevisedDate' | 'qa1TargetDate' | 'qa1RevisedDate' | 'qa2TargetDate' | 'qa2RevisedDate',
      newDate: Date | null,
      user: string,
      team: 'Dev' | 'QA' | 'Support' | 'Admin',
      freeze: boolean
    ) => {
      const fieldLabels: Record<string, string> = {
        dev1TargetDate: 'Dev 1 Target Date',
        dev1RevisedDate: 'Dev 1 Revised Date',
        dev2TargetDate: 'Dev 2 Target Date',
        dev2RevisedDate: 'Dev 2 Revised Date',
        qa1TargetDate: 'QA 1 Target Date',
        qa1RevisedDate: 'QA 1 Revised Date',
        qa2TargetDate: 'QA 2 Target Date',
        qa2RevisedDate: 'QA 2 Revised Date',
      };

      setTickets(prevTickets => {
        const targetDatesMap = loadPersistentTargetDates();

        const updated = prevTickets.map(t => {
          if (t.ticketNo !== ticketNo) return t;

          const oldDate = t[field];
          const oldFormatted = oldDate ? formatDateToYMD(oldDate) : null;
          const newFormatted = newDate ? formatDateToYMD(newDate) : null;

          const currentMeta = t.targetDatesMeta || {
            dev1TargetDate: t.dev1TargetDate,
            dev1RevisedDate: t.dev1RevisedDate,
            dev2TargetDate: t.dev2TargetDate,
            dev2RevisedDate: t.dev2RevisedDate,
            qa1TargetDate: t.qa1TargetDate,
            qa1RevisedDate: t.qa1RevisedDate,
            qa2TargetDate: t.qa2TargetDate,
            qa2RevisedDate: t.qa2RevisedDate,
            frozenFields: {},
            frozenBy: {},
            history: [],
          };

          const newHistory = [...currentMeta.history];
          if (oldFormatted !== newFormatted) {
            newHistory.unshift({
              id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              field,
              fieldLabel: fieldLabels[field] || field,
              oldValue: oldFormatted,
              newValue: newFormatted,
              updatedBy: user,
              team,
              timestamp: new Date().toLocaleString(),
            });
          }

          const newFrozen = { ...currentMeta.frozenFields };
          const newFrozenBy = { ...currentMeta.frozenBy };
          if (freeze && newDate) {
            newFrozen[field] = true;
            newFrozenBy[field] = `${user} (${team})`;
          }

          const updatedTargetDatesMeta = {
            ...currentMeta,
            [field]: newDate,
            frozenFields: newFrozen,
            frozenBy: newFrozenBy,
            history: newHistory,
          };

          // Save to persistent storage for re-upload protection
          targetDatesMap[ticketNo] = {
            dev1TargetDate: field === 'dev1TargetDate' ? newFormatted : (t.dev1TargetDate ? formatDateToYMD(t.dev1TargetDate) : null),
            dev1RevisedDate: field === 'dev1RevisedDate' ? newFormatted : (t.dev1RevisedDate ? formatDateToYMD(t.dev1RevisedDate) : null),
            dev2TargetDate: field === 'dev2TargetDate' ? newFormatted : (t.dev2TargetDate ? formatDateToYMD(t.dev2TargetDate) : null),
            dev2RevisedDate: field === 'dev2RevisedDate' ? newFormatted : (t.dev2RevisedDate ? formatDateToYMD(t.dev2RevisedDate) : null),
            qa1TargetDate: field === 'qa1TargetDate' ? newFormatted : (t.qa1TargetDate ? formatDateToYMD(t.qa1TargetDate) : null),
            qa1RevisedDate: field === 'qa1RevisedDate' ? newFormatted : (t.qa1RevisedDate ? formatDateToYMD(t.qa1RevisedDate) : null),
            qa2TargetDate: field === 'qa2TargetDate' ? newFormatted : (t.qa2TargetDate ? formatDateToYMD(t.qa2TargetDate) : null),
            qa2RevisedDate: field === 'qa2RevisedDate' ? newFormatted : (t.qa2RevisedDate ? formatDateToYMD(t.qa2RevisedDate) : null),
            frozenFields: newFrozen,
            frozenBy: newFrozenBy,
            history: newHistory,
          };

          const newTicketObj: Ticket = {
            ...t,
            [field]: newDate,
            targetDatesMeta: updatedTargetDatesMeta,
          };

          // Also keep general devTargetDate / qaTargetDate in sync
          if (field === 'dev1TargetDate' || field === 'dev1RevisedDate') {
            newTicketObj.devTargetDate = newTicketObj.dev1TargetDate;
            newTicketObj.devRevisedDate = newTicketObj.dev1RevisedDate;
          }
          if (field === 'qa1TargetDate' || field === 'qa1RevisedDate') {
            newTicketObj.qaTargetDate = newTicketObj.qa1TargetDate;
            newTicketObj.qaRevisedDate = newTicketObj.qa1RevisedDate;
          }

          return newTicketObj;
        });

        savePersistentTargetDates(targetDatesMap);
        return updated;
      });
    },
    [tickets.length]
  );

  // Unlock / unfreeze a field (only permitted by user who froze it or Admin)
  const unlockTicketField = useCallback(
    (ticketNo: string, field: string, user: string): boolean => {
      let allowed = false;

      setTickets(prevTickets => {
        const targetDatesMap = loadPersistentTargetDates();

        const updated = prevTickets.map(t => {
          if (t.ticketNo !== ticketNo) return t;

          const currentMeta = t.targetDatesMeta;
          if (!currentMeta) return t;

          const frozenByUser = currentMeta.frozenBy[field] || '';
          const userLower = user.toLowerCase().trim();
          const isOwner = frozenByUser.toLowerCase().includes(userLower) || userLower === 'admin';

          if (!isOwner) {
            allowed = false;
            return t;
          }

          allowed = true;
          const newFrozen = { ...currentMeta.frozenFields };
          delete newFrozen[field];

          const newMeta = {
            ...currentMeta,
            frozenFields: newFrozen,
            history: [
              {
                id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
                field,
                fieldLabel: field,
                oldValue: 'Locked/Frozen',
                newValue: 'Unlocked for editing',
                updatedBy: user,
                team: 'Admin' as const,
                timestamp: new Date().toLocaleString(),
              },
              ...currentMeta.history,
            ],
          };

          if (targetDatesMap[ticketNo]) {
            targetDatesMap[ticketNo].frozenFields = newFrozen;
            targetDatesMap[ticketNo].history = newMeta.history;
          }

          return {
            ...t,
            targetDatesMeta: newMeta,
          };
        });

        if (allowed) {
          savePersistentTargetDates(targetDatesMap);
        }
        return updated;
      });

      return allowed;
    },
    [tickets.length]
  );

  // Memoized Metrics Calculations
  const dashboardKpis = useMemo(() => {
    return computeDashboardKpis(
      tickets,
      dailyReportTickets,
      ticketsDetailsAll
    );
  }, [tickets, dailyReportTickets, ticketsDetailsAll]);

  const departmentMetrics = useMemo(() => {
    return computeDepartmentMetrics(tickets);
  }, [tickets]);

  const value: TicketContextValue = {
    tickets,
    dailyReportTickets,
    allSupportTickets,
    ticketsDetailsAll,
    rawHeaders,
    fileMeta,
    warnings,
    activePage,
    setActivePage,
    goBack,
    canGoBack,
    previousPage,
    openRootPage,
    filters,
    setFilters,
    resetFilters,
    selectedTicket,
    setSelectedTicket,
    selectedAgingBucket,
    setSelectedAgingBucket,
    isUploadModalOpen,
    setIsUploadModalOpen,
    toastMessage,
    setToastMessage,
    dismissWarning,
    loadNewFile,
    clearAllData,
    updateTicketTargetDate,
    unlockTicketField,
    dashboardKpis,
    departmentMetrics,
  };

  return <TicketContext.Provider value={value}>{children}</TicketContext.Provider>;
};

export function useTickets(): TicketContextValue {
  const context = useContext(TicketContext);
  if (!context) {
    throw new Error('useTickets must be used within a TicketProvider');
  }
  return context;
}
