import React, { useEffect, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Menu,
  ArrowLeft,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { getAllTicketsTitle } from '../utils/drilldownTitle';
import { loadEscalationData } from '../utils/escalationParser';
import { EscalationFileMeta } from '../types/escalation';

interface TopHeaderProps {
  onToggleSidebar: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onToggleSidebar }) => {
  const {
    activePage,
    fileMeta,
    setIsUploadModalOpen,
    goBack,
    canGoBack,
    filters,
  } = useTickets();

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
      case 'support-review':
        return 'Support Review';
      default:
        return 'Tactive Support Portal';
    }
  };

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
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onToggleSidebar}
          aria-label="Toggle Navigation Sidebar"
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>

        {canGoBack && (
          <button
            onClick={goBack}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-medium transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back</span>
          </button>
        )}

        <h1 className="text-base font-bold text-slate-900 tracking-tight truncate">
          {getPageTitle()}
        </h1>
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
          <span>{isEscalationPage ? 'Upload Escalation' : 'Upload Excel'}</span>
        </button>
      </div>
    </header>
  );
};
