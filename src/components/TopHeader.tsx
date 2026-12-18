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
        return 'Dashboard Overview';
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
      case 'overdue-tickets':
        return 'Overdue Tickets';
      case 'target-dates':
        return 'Target Date Management';
      case 'temp-sol-registry':
        return 'Client-wise Temp Sol Registry';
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
    dashboard: 'Dashboard',
    'escalation-dashboard': 'Wednesday Escalations',
    'escalation-wednesday': 'Wednesday Escalations',
    'escalation-friday': 'Friday Escalations',
    'all-tickets': 'Tickets',
    'ticket-list': 'Ticket List',
    'daily-reports': 'Daily Reports',
    'live-monitoring': 'Live Stoppage',
    'overdue-tickets': 'Overdue Tickets',
    'target-dates': 'Target Date Management',
    'temp-sol-registry': 'Temp Sol Registry',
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

  const activePillMeta = isEscalationPage
    ? escalationMeta
    : fileMeta;

  const handleUploadClick = () => {
    if (isEscalationPage) {
      window.dispatchEvent(new CustomEvent('open-escalation-upload'));
    } else {
      setIsUploadModalOpen(true);
    }
  };

  return (
    <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Hamburger, Back Button & Title */}
      <div className="flex items-center gap-2 min-w-0">
        {canGoBack && (
          <>
            <button
              onClick={goBack}
              title={`Back to ${backLabel} (Alt + ←)`}
              aria-label={`Back to ${backLabel}`}
              className="group inline-flex items-center gap-1 h-8 pl-1.5 pr-2.5 rounded-md text-sm font-medium text-slate-500 transition-colors cursor-pointer shrink-0 hover:bg-slate-100 hover:text-[#006B81] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#006B81]/40"
            >
              <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
              <span className="hidden sm:inline whitespace-nowrap">{backLabel}</span>
            </button>
            <span className="text-slate-300 text-lg font-light select-none shrink-0" aria-hidden="true">/</span>
          </>
        )}

        {activePage === 'support-review' && supportReviewItem ? (
          // Support Review: main title, then "/ <screen>" smaller and lighter on the same line
          <h1 className="flex items-baseline gap-2 min-w-0">
            <span className="text-xl font-extrabold text-slate-900 uppercase tracking-wide whitespace-nowrap">
              Support Review
            </span>
            <span className="text-slate-300 text-lg font-light select-none" aria-hidden="true">/</span>
            <span className="text-sm font-semibold text-[#006B81]/70 truncate">{supportReviewItem.label}</span>
          </h1>
        ) : (
          <h1 className="text-xl font-extrabold text-slate-900 uppercase tracking-wide truncate">
            {getPageTitle()}
          </h1>
        )}
      </div>

      {/* Right: File Pill + Upload Button */}
      <div className="flex items-center gap-2.5 shrink-0">
        {activePillMeta && (
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700">
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#006B81] shrink-0" />
            <span className="font-medium max-w-[200px] truncate" title={activePillMeta.fileName}>
              {activePillMeta.fileName}
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500 tabular-nums">{activePillMeta.recordCount.toLocaleString()}</span>
          </div>
        )}

        <button
          onClick={handleUploadClick}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#006B81] hover:bg-[#005567] transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{activePillMeta ? 'Replace' : 'Upload'} {isEscalationPage ? 'Escalation Sheet' : 'As on Date Sheet'}</span>
        </button>
      </div>
    </header>
  );
};
