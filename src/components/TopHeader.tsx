import React, { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  ChevronLeft,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { getAllTicketsTitle } from '../utils/drilldownTitle';
import { getTicketListTitle } from '../pages/TicketListPage';
import { loadEscalationData } from '../utils/escalationParser';
import { EscalationFileMeta } from '../types/escalation';
import { loadTargetDates, TARGET_DATE_EVENT } from '../utils/targetDateSheet';
import { NAV_ITEMS as SR_NAV_ITEMS, useSupportReviewTab } from '../support-review/navStore';

export const TopHeader: React.FC = () => {
  const {
    activePage,
    fileMeta,
    setIsUploadModalOpen,
    goBack,
    canGoBack,
    previousPage,
    filters,
    selectedAgingBucket,
  } = useTickets();
  const supportReviewTab = useSupportReviewTab();
  const supportReviewItem = SR_NAV_ITEMS.find(n => n.id === supportReviewTab);

  const getPageTitle = () => {
    switch (activePage) {
      case 'dashboard':
        return 'Summary Overview';
      case 'escalation-dashboard':
      case 'escalation-wednesday':
        return 'Wednesday Escalations';
      case 'escalation-friday':
        return 'Friday Escalations';
      case 'all-tickets':
        return getAllTicketsTitle(filters);
      case 'ticket-list':
        return getTicketListTitle(selectedAgingBucket);
      case 'daily-reports':
        return 'Daily Reports';
      case 'live-monitoring':
        return 'Live Stoppage';
      case 'target-dates':
        return 'Target Date Management';
      case 'temp-sol-registry':
        return 'Client-wise Temp Sol Registry';
      case 'reopen-status':
        return 'Reopen Summary';
      case 'temp-sol-analysis':
        return 'Temp Sol Analysis';
      case 'support-tat':
        return 'Support Live Stoppage TAT';
      case 'support-review': {
        const sub = SR_NAV_ITEMS.find(n => n.id === supportReviewTab)?.label;
        return sub ? `Support Review / ${sub}` : 'Support Review';
      }
      default:
        return 'Tactive Support Portal';
    }
  };

  // Short names for the page the Back button returns to
  const PAGE_LABELS: Record<string, string> = {
    dashboard: 'Summary Overview',
    'escalation-dashboard': 'Wednesday Escalations',
    'escalation-wednesday': 'Wednesday Escalations',
    'escalation-friday': 'Friday Escalations',
    'all-tickets': 'Tickets',
    'ticket-list': 'Ticket List',
    'daily-reports': 'Daily Reports',
    'live-monitoring': 'Live Stoppage',
    'target-dates': 'Target Date Management',
    'temp-sol-registry': 'Temp Sol Registry',
    'reopen-status': 'Reopen Summary',
    'temp-sol-analysis': 'Temp Sol Analysis',
    'support-tat': 'Support Live Stoppage TAT',
    'support-review': 'Support Review',
  };
  const backLabel = previousPage ? PAGE_LABELS[previousPage] || 'Previous Page' : '';

  // Keyboard (Alt + ←) and mouse side "back" button go back inside the portal
  // instead of leaving the site.
  useEffect(() => {
    if (!canGoBack) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
      }
    };
    const onMouse = (e: MouseEvent) => {
      if (e.button === 3) {
        e.preventDefault();
        goBack();
      }
    };
    const blockMouseDown = (e: MouseEvent) => {
      if (e.button === 3) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mouseup', onMouse);
    window.addEventListener('mousedown', blockMouseDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mouseup', onMouse);
      window.removeEventListener('mousedown', blockMouseDown);
    };
  }, [canGoBack, goBack]);

  const isEscalationPage =
    activePage === 'escalation-dashboard' ||
    activePage === 'escalation-wednesday' ||
    activePage === 'escalation-friday';

  const [escalationMeta, setEscalationMeta] = useState<EscalationFileMeta | null>(null);

  useEffect(() => {
    const refreshEscalationMeta = () => {
      const day = activePage === 'escalation-friday' ? 'friday' : 'wednesday';
      const loaded = loadEscalationData(day);
      setEscalationMeta(loaded.meta);
    };
    refreshEscalationMeta();
    window.addEventListener('escalation-data-updated', refreshEscalationMeta);
    return () => window.removeEventListener('escalation-data-updated', refreshEscalationMeta);
  }, [activePage]);

  // Target Date Management has its own As on Date Sheet
  const isTargetDatePage = activePage === 'target-dates';
  const [targetDateMeta, setTargetDateMeta] = useState(() => loadTargetDates()?.meta ?? null);
  useEffect(() => {
    const refresh = () => setTargetDateMeta(loadTargetDates()?.meta ?? null);
    window.addEventListener(TARGET_DATE_EVENT, refresh);
    return () => window.removeEventListener(TARGET_DATE_EVENT, refresh);
  }, []);

  const activePillMeta = isEscalationPage
    ? escalationMeta
    : isTargetDatePage
      ? targetDateMeta
      : fileMeta;

  // When the sheet was uploaded
  const uploadedAtText = (() => {
    const raw = activePillMeta?.uploadedAt;
    if (!raw) return '';
    const d = raw instanceof Date ? raw : new Date(raw);
    if (isNaN(d.getTime())) return '';
    // Today 10:00 AM / Yesterday 10:00 AM / older: date only (16 Dec 2026)
    const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86400000);
    const time = d
      .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (dayDiff === 0) return `Today ${time}`;
    if (dayDiff === 1) return `Yesterday ${time}`;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  })();

  const handleUploadClick = () => {
    if (isEscalationPage) {
      window.dispatchEvent(new CustomEvent('open-escalation-upload'));
    } else {
      setIsUploadModalOpen(true);
    }
  };

  return (
    <header className="sticky top-0 z-40 h-14 bg-white/95 backdrop-blur border-b border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)] px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Back button + title.
          Same style everywhere: Main Page (bold, Each Word With a Capital) / sub page (small, light teal).
          Drill-down: main = page we came from, sub = current page; only the Back button goes back. */}
      {(() => {
        const isReview = activePage === 'support-review' && !!supportReviewItem;
        const main = canGoBack ? backLabel : isReview ? 'Support Review' : getPageTitle();
        const sub = canGoBack ? getPageTitle() : isReview ? supportReviewItem!.label : '';
        return (
          <div className="flex items-center gap-3 min-w-0">
            {canGoBack && (
              <button
                onClick={goBack}
                title={`Back to ${backLabel} (Alt + ←)`}
                aria-label={`Back to ${backLabel}`}
                className="group h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors cursor-pointer shrink-0 hover:border-[#006B81]/40 hover:bg-[#E6F3F6] hover:text-[#006B81] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006B81]/40"
              >
                <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              </button>
            )}
            <h1 className="flex items-baseline gap-2 min-w-0">
              <span className={`text-xl font-extrabold text-slate-900 tracking-tight ${sub ? 'whitespace-nowrap' : 'truncate'}`}>
                {main}
              </span>
              {sub && (
                <>
                  <span className="text-slate-300 text-lg font-light select-none shrink-0" aria-hidden="true">/</span>
                  <span className="text-sm font-semibold text-[#006B81]/70 truncate" title={sub}>
                    {sub}
                  </span>
                </>
              )}
            </h1>
          </div>
        );
      })()}

      {/* Right: File Pill + Upload Button */}
      <div className="flex items-center gap-2.5 shrink-0">
        {activePillMeta && (
          <div className="hidden md:flex items-center gap-2 h-8 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
            <span className="relative flex shrink-0" title="Sheet loaded">
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#006B81]" />
              <span className="absolute -right-0.5 -bottom-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-1 ring-white" />
            </span>
            <span className="font-medium max-w-[200px] truncate" title={activePillMeta.fileName}>
              {activePillMeta.fileName}
            </span>
            {uploadedAtText && (
              <>
                <span className="w-px h-3.5 bg-slate-300" aria-hidden="true" />
                <span className="text-slate-500 whitespace-nowrap" title="Uploaded">
                  {uploadedAtText}
                </span>
              </>
            )}
          </div>
        )}

        <button
          onClick={handleUploadClick}
          className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold text-white bg-[#006B81] hover:bg-[#005567] shadow-xs transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{activePillMeta ? 'Replace' : 'Upload'} {isEscalationPage ? 'Escalation Sheet' : isTargetDatePage ? 'As on Date Sheet' : 'Dashboard Sheet'}</span>
        </button>
      </div>
    </header>
  );
};
