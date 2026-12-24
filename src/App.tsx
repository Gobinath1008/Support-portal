import React, { useEffect, useState } from 'react';
import { useTickets, TicketProvider } from './context/TicketContext';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { UploadModal } from './components/UploadModal';
import { TicketDetailDrawer } from './components/TicketDetailDrawer';
import { TicketListPage } from './pages/TicketListPage';
import { Toast } from './components/Toast';

import { DashboardPage } from './pages/DashboardPage';
import { EscalationDashboardPage } from './pages/EscalationDashboardPage';
import { AllTicketsPage } from './pages/AllTicketsPage';
import { DailyReportsPage } from './pages/DailyReportsPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { OverdueTicketsPage } from './pages/OverdueTicketsPage';
import { TargetDateManagementPage } from './pages/TargetDateManagementPage';
import { TempSolRegistryPage } from './pages/TempSolRegistryPage';
import { ReopenStatusPage } from './pages/ReopenStatusPage';
import { TempSolAnalysisPage } from './pages/TempSolAnalysisPage';
import SupportReviewApp from './support-review/SupportReviewApp';

const MainPortalLayout: React.FC = () => {
  const { activePage, setActivePage, openRootPage, isUploadModalOpen, setIsUploadModalOpen } = useTickets();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    window.matchMedia('(max-width: 767px)').matches
  );

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia('(max-width: 767px)');
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      setSidebarCollapsed(event.matches);
    };

    mobileBreakpoint.addEventListener('change', handleBreakpointChange);
    return () => mobileBreakpoint.removeEventListener('change', handleBreakpointChange);
  }, []);

  const renderActivePage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'temp-sol-registry':
        return <TempSolRegistryPage />;
      case 'reopen-status':
        return <ReopenStatusPage />;
      case 'temp-sol-analysis':
        return <TempSolAnalysisPage />;
      case 'escalation-dashboard':
      case 'escalation-wednesday':
        return <EscalationDashboardPage key="wednesday" initialDay="wednesday" />;
      case 'escalation-friday':
        return <EscalationDashboardPage key="friday" initialDay="friday" />;
      case 'all-tickets':
        return <AllTicketsPage />;
      case 'daily-reports':
        return <DailyReportsPage />;
      case 'live-monitoring':
        return <LiveMonitoringPage />;
      case 'overdue-tickets':
        return <OverdueTicketsPage />;
      case 'target-dates':
        return <TargetDateManagementPage />;
      case 'ticket-list':
        return <TicketListPage />;
      case 'support-review':
        // Shown inside the main portal header / sidebar
        return <SupportReviewApp embedded onBack={() => openRootPage('dashboard')} />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex w-full max-w-full overflow-x-clip">
      {/* Persistent Left Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(prev => !prev)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 w-full max-w-full overflow-x-clip transition-[margin-left] duration-200 ease-in-out ${
          sidebarCollapsed ? 'ml-16' : 'ml-60'
        }`}
      >
        <TopHeader />

        <main className="flex-1 px-4 py-5 sm:px-6 max-w-[1600px] w-full mx-auto min-w-0">
          {renderActivePage()}
        </main>
      </div>

      {/* Modals, Drawers & Toasts */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
      <TicketDetailDrawer />
      <Toast />
    </div>
  );
};

export default function App() {
  return (
    <TicketProvider>
      <MainPortalLayout />
    </TicketProvider>
  );
}
