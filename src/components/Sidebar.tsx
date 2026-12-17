import React, { useState } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  AlertTriangle,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Calendar,
  BarChart3,
  ClipboardList,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { activePage, openRootPage, overdueData } = useTickets();
  const [escalationExpanded, setEscalationExpanded] = useState<boolean>(true);

  const isEscalationActive =
    activePage === 'escalation-dashboard' ||
    activePage === 'escalation-wednesday' ||
    activePage === 'escalation-friday';

  const handleEscalationToggle = () => {
    if (collapsed) {
      onToggleCollapse();
      setEscalationExpanded(true);
    } else {
      setEscalationExpanded(prev => !prev);
    }
  };

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 h-screen z-30 flex flex-col justify-between transition-[width] duration-200 ease-in-out bg-white text-slate-700 select-none will-change-[width] border-r border-slate-200 overflow-y-auto ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      {/* Top Section: Branding & Navigation */}
      <div>
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-slate-200 ${
            collapsed ? 'justify-center px-0' : 'justify-between px-4'
          }`}
        >
          {!collapsed ? (
            <>
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#0F172A] to-[#006B81] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <span className="font-extrabold text-base">T</span>
                </div>
                <div className="flex items-baseline gap-1.5 overflow-hidden">
                  <span className="font-extrabold text-slate-900 text-lg tracking-tight leading-none">Tactive</span>
                  <span className="font-extrabold text-slate-900 text-lg tracking-tight leading-none">Support</span>
                </div>
              </div>
              <button
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="flex w-7 h-7 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-800 items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="w-8 h-8 rounded-md bg-gradient-to-br from-[#0F172A] to-[#006B81] text-white flex items-center justify-center hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span className="font-bold text-sm">T</span>
            </button>
          )}
        </div>

        {/* Navigation Section Label */}
        {!collapsed && (
          <div className="px-4 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Navigation
          </div>
        )}

        {/* Navigation Items */}
        <nav className={`space-y-1 ${collapsed ? 'px-2 mt-3' : 'px-2.5'}`}>
          {/* 1. Dashboard */}
          <button
            onClick={() => openRootPage('dashboard')}
            title="Dashboard"
            className={`flex items-center transition-colors cursor-pointer ${
              collapsed ? 'h-10 w-10 justify-center rounded-lg mx-auto' : 'w-full gap-2.5 px-3 py-2 rounded-lg text-[13px]'
            } ${
              activePage === 'dashboard'
                ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <LayoutDashboard
              className={`w-4 h-4 shrink-0 ${
                activePage === 'dashboard' ? 'text-[#006B81]' : 'text-slate-500'
              }`}
            />
            {!collapsed && <span className="truncate">Dashboard</span>}
          </button>

          {/* Client-wise Temp Sol Registry */}
          <button
            onClick={() => openRootPage('temp-sol-registry')}
            title="Client-wise Registry"
            className={`flex items-center transition-colors cursor-pointer ${
              collapsed ? 'h-10 w-10 justify-center rounded-lg mx-auto' : 'w-full gap-2.5 px-3 py-2 rounded-lg text-[13px]'
            } ${
              activePage === 'temp-sol-registry'
                ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <ClipboardList
              className={`w-4 h-4 shrink-0 ${
                activePage === 'temp-sol-registry' ? 'text-[#006B81]' : 'text-slate-500'
              }`}
            />
            {!collapsed && <span className="truncate">Client-wise Registry</span>}
          </button>

          {/* 2. Escalation Dashboard */}
          <div>
            <button
              onClick={handleEscalationToggle}
              title="Escalation Dashboard"
              className={`flex items-center transition-colors cursor-pointer ${
                collapsed ? 'h-10 w-10 justify-center rounded-lg mx-auto' : 'w-full justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px]'
              } ${
                isEscalationActive
                  ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                  : 'text-slate-700 hover:bg-slate-100 font-medium'
              }`}
            >
              <div className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'gap-2.5'}`}>
                <TrendingUp
                  className={`w-4 h-4 shrink-0 ${
                    isEscalationActive ? 'text-[#006B81]' : 'text-slate-500'
                  }`}
                />
                {!collapsed && <span className="truncate">Escalations</span>}
              </div>
              {!collapsed && (
                <span className="text-slate-400">
                  {escalationExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </span>
              )}
            </button>

            {!collapsed && escalationExpanded && (
              <div className="ml-4 pl-3 mt-1 space-y-0.5 border-l border-slate-200">
                <button
                  onClick={() => openRootPage('escalation-wednesday')}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    activePage === 'escalation-wednesday'
                      ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>Wednesday</span>
                </button>

                <button
                  onClick={() => openRootPage('escalation-friday')}
                  className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    activePage === 'escalation-friday'
                      ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 font-medium'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>Friday</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. Overdue Tickets */}
          <button
            onClick={() => openRootPage('overdue-tickets')}
            title="Overdue Tickets"
            className={`flex items-center transition-colors cursor-pointer ${
              collapsed ? 'h-10 w-10 justify-center rounded-lg mx-auto' : 'w-full gap-2.5 px-3 py-2 rounded-lg text-[13px]'
            } ${
              activePage === 'overdue-tickets'
                ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                activePage === 'overdue-tickets' ? 'text-[#006B81]' : 'text-slate-500'
              }`}
            />
            {!collapsed && <span className="truncate">Overdue Tickets</span>}
            {!collapsed && overdueData.uniqueOverdueCount > 0 && (
              <span className="ml-auto text-[11px] px-1.5 py-0.5 rounded-md font-semibold bg-slate-900 text-white tabular-nums">
                {overdueData.uniqueOverdueCount}
              </span>
            )}
          </button>

          {/* 4. Target Date Management */}
          <button
            onClick={() => openRootPage('target-dates')}
            title="Target Date Management"
            className={`flex items-center transition-colors cursor-pointer ${
              collapsed ? 'h-10 w-10 justify-center rounded-lg mx-auto' : 'w-full gap-2.5 px-3 py-2 rounded-lg text-[13px]'
            } ${
              activePage === 'target-dates'
                ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <Calendar
              className={`w-4 h-4 shrink-0 ${
                activePage === 'target-dates' ? 'text-[#006B81]' : 'text-slate-500'
              }`}
            />
            {!collapsed && <span className="truncate">Target Date Management</span>}
          </button>

          {/* 5. Support Review */}
          <button
            onClick={() => openRootPage('support-review')}
            title="Support Review"
            className={`flex items-center transition-colors cursor-pointer ${
              collapsed ? 'h-10 w-10 justify-center rounded-lg mx-auto' : 'w-full gap-2.5 px-3 py-2 rounded-lg text-[13px]'
            } ${
              activePage === 'support-review'
                ? 'bg-[#E6F3F6] text-[#006B81] font-semibold'
                : 'text-slate-700 hover:bg-slate-100 font-medium'
            }`}
          >
            <BarChart3
              className={`w-4 h-4 shrink-0 ${
                activePage === 'support-review' ? 'text-[#006B81]' : 'text-slate-500'
              }`}
            />
            {!collapsed && <span className="truncate">Support Review</span>}
          </button>
        </nav>
      </div>

      {/* Bottom Footer Section */}
      <div className={`p-3 border-t border-slate-200 ${collapsed ? 'flex justify-center' : ''}`}>
        {!collapsed ? (
          <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
            <span className="font-medium text-slate-600">Tactive Portal</span>
            <span className="font-mono text-slate-400">v1.2</span>
          </div>
        ) : (
          <span className="text-[10px] font-mono text-slate-400">v1.2</span>
        )}
      </div>
    </aside>
  );
};
