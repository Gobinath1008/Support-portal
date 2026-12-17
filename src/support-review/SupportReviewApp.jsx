import React, { useState } from 'react';
import {
  FileSpreadsheet,
  BarChart3,
  TrendingUp,
  UploadCloud,
  RefreshCw,
  Clock,
  Menu,
  X,
  CheckCircle2,
  Trash2,
  AlertCircle,
  Loader2,
  PackageCheck,
  FileText,
  GitCompare,
  CalendarCheck,
  ArrowLeft,
  Layers,
  Users,
} from 'lucide-react';
import { DashboardProvider, useDashboard } from './context/DashboardContext';
import ClientDetailsPage from './pages/ClientDetailsPage';
import Page3DefectSummary from './pages/Page3DefectSummary';
import ReleasedSummaryPage from './pages/ReleasedSummaryPage';
import ReleaseStatusPage from './pages/ReleaseStatusPage';
import RaisedVsReleasedPage from './pages/RaisedVsReleasedPage';
import MonthlyTicketTrackerPage from './pages/MonthlyTicketTrackerPage';
import DataReportPage from './pages/DataReportPage';
import MeetingSlidesPage from './pages/MeetingSlidesPage';
import IopPage from './pages/IopPage';
import { REPORT_PAGE_ORDER, isPageFilterApplied } from './utils/reportBuilder';

const NAV_ITEMS = [
  { id: 'client-details', label: 'Client Details', icon: Users },
  { id: 'defect-summary', label: 'Month-wise Defect Summary', icon: BarChart3, filterKey: 'defectSummary' },
  { id: 'iop', label: 'IOP List', icon: Layers, filterKey: 'iop' },
  { id: 'release-status', label: 'Live Stoppage Summary', icon: PackageCheck, filterKey: 'liveStatus' },
  { id: 'released-summary', label: 'Released Summary', icon: TrendingUp, filterKey: 'releasedSummary' },
  { id: 'raised-vs-released', label: 'Raised vs Released', icon: GitCompare, filterKey: 'raisedVsReleased' },
  { id: 'monthly-ticket-tracker', label: 'Monthly Ticket Tracker', icon: CalendarCheck, filterKey: 'monthlyTracker' },
  { id: 'meeting-slides', label: 'Additional Slides', icon: FileText },
  { id: 'data-report', label: 'Download Report', icon: FileText, showBadge: true },
];

function SupportReviewLayout({ onBack }) {
  const {
    data,
    isProcessing,
    error,
    setError,
    uploadFile,
    clearData,
    triggerUpload,
    fileInputRef,
    filters,
    meetingSlides,
  } = useDashboard();

  const readyFilterCount = data
    ? REPORT_PAGE_ORDER.filter(p => isPageFilterApplied(filters?.[p.filterKey || p.key])).length
    : 0;
  const meetingSlideCount = meetingSlides.filter(
    (slide) => slide.title.trim() || slide.content.trim()
  ).length;
  const totalReportCount = REPORT_PAGE_ORDER.length + meetingSlideCount;
  const readyReportCount = readyFilterCount + meetingSlideCount;

  const [activeTab, setActiveTab] = useState('defect-summary');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleFileChange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadFile(file);
    } catch {
      // Error state is handled by context
    } finally {
      e.target.value = '';
    }
  };

  const formattedDate = data?.uploadedAt
    ? new Date(data.uploadedAt).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  const renderPage = () => {
    switch (activeTab) {
      case 'client-details':
        return <ClientDetailsPage />;
      case 'release-status':
        return <ReleaseStatusPage />;
      case 'released-summary':
        return <ReleasedSummaryPage />;
      case 'raised-vs-released':
        return <RaisedVsReleasedPage />;
      case 'monthly-ticket-tracker':
        return <MonthlyTicketTrackerPage />;
      case 'iop':
        return <IopPage />;
      case 'data-report':
        return <DataReportPage />;
      case 'meeting-slides':
        return <MeetingSlidesPage />;
      case 'defect-summary':
      default:
        return <Page3DefectSummary />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Hidden shared file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-68 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#006B81] text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">Support Review</p>
              <p className="text-[11px] font-medium text-slate-500">Daily Defect Summary</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Back to Tactive Support Dashboard */}
        <div className="px-3 pt-3 pb-1">
          <button
            type="button"
            onClick={onBack}
            className="w-full flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#006B81] bg-[#E6F3F6] hover:bg-[#d5ecf2] border border-[#006B81]/20 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Tactive Support</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ id, label, icon: Icon, showBadge, filterKey }) => {
            const isActive = activeTab === id;
            const filterReady = Boolean(data) && filterKey ? isPageFilterApplied(filters?.[filterKey]) : false;
            return (
              <button
                type="button"
                key={id}
                onClick={() => {
                  setActiveTab(id);
                  setMobileOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#E6F3F6] text-[#006B81] border border-[#006B81]/20 shadow-2xs font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {filterReady && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                {showBadge && Boolean(data) && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      readyReportCount === totalReportCount
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#006B81] text-white'
                    }`}
                  >
                    {readyReportCount}/{totalReportCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 bg-slate-50/70">
          {data ? (
            <div className="text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Excel Loaded</span>
              </div>
              <p className="text-slate-600 truncate" title={data.fileName}>
                {data.fileName}
              </p>
              <p className="text-slate-400">{data.sheetNames?.length || 0} sheets parsed</p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Upload the <strong>Daily Basis Sheet</strong> (Excel) from the top-right button to load data.
            </p>
          )}
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
              title="Back to Tactive Support Dashboard"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
              Support Review Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {data && (
              <div className="hidden md:flex items-center gap-3 text-xs text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
                <span className="font-medium text-slate-800 max-w-48 truncate" title={data.fileName}>
                  {data.fileName}
                </span>
                {formattedDate && (
                  <span className="flex items-center gap-1 text-slate-500 border-l border-slate-300 pl-3">
                    <Clock className="w-3.5 h-3.5" />
                    {formattedDate}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={triggerUpload}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium disabled:opacity-50 transition-colors cursor-pointer ${
                data
                  ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  : 'bg-[#006B81] text-white hover:bg-[#005567] shadow-xs'
              }`}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : data ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Replace Daily Basis Sheet</span>
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  <span>Upload Daily Basis Sheet</span>
                </>
              )}
            </button>

            {data && (
              <button
                type="button"
                onClick={clearData}
                title="Clear loaded data"
                className="inline-flex items-center gap-1 p-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 text-sm text-rose-800">
                <p className="font-semibold">Unable to process Excel file</p>
                <p className="mt-0.5">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {renderPage()}
        </main>
      </div>
    </div>
  );
}

export default function SupportReviewApp({ onBack }) {
  return (
    <DashboardProvider>
      <SupportReviewLayout onBack={onBack} />
    </DashboardProvider>
  );
}
