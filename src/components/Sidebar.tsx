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
  RotateCcw,
  Timer,
  LucideIcon,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useTickets } from '../context/TicketContext';
import { NAV_ITEMS as SR_NAV_ITEMS, useSupportReviewTab, setSupportReviewTab } from '../support-review/navStore';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

const ACTIVE = 'bg-[#006B81] text-white font-semibold shadow-sm shadow-[#006B81]/20';
const IDLE = 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium';
// Sub-items (Wednesday / Friday, Support Review screens)
const SUB_ACTIVE = 'bg-[#E6F3F6] text-[#006B81] font-semibold';
// Group header (Escalations / Support Review) when one of its sub-items is open
const GROUP_ACTIVE = 'text-[#006B81] font-semibold hover:bg-slate-100';

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { activePage, openRootPage } = useTickets();
  const [escalationExpanded, setEscalationExpanded] = useState<boolean>(false);
  const [reviewExpanded, setReviewExpanded] = useState<boolean>(false);
  // Collapsed sidebar: hovering the logo opens it over the page until the mouse leaves
  const [hoverOpen, setHoverOpen] = useState<boolean>(false);
  const open = !collapsed || hoverOpen;
  const reviewTab = useSupportReviewTab();
  const isReviewActive = activePage === 'support-review';

  const isEscalationActive =
    activePage === 'escalation-dashboard' ||
    activePage === 'escalation-wednesday' ||
    activePage === 'escalation-friday';

  // Collapsed (not hover-open): a group icon opens the sidebar
  const handleGroupToggle = (setExpanded: React.Dispatch<React.SetStateAction<boolean>>, onOpen?: () => void) => {
    if (!open) {
      onToggleCollapse();
      setExpanded(true);
      onOpen?.();
    } else {
      setExpanded(prev => !prev);
    }
  };

  const openReviewScreen = (id: string) => {
    setSupportReviewTab(id);
    if (!isReviewActive) openRootPage('support-review');
    window.scrollTo({ top: 0 });
  };

  // One look for every top-level item: left accent bar when active
  const itemClass = (active: boolean, group = false) =>
    `relative flex items-center transition-colors cursor-pointer ${
      open ? 'w-full gap-2.5 px-3 py-2 rounded-lg text-sm' : 'h-10 w-10 justify-center rounded-lg mx-auto'
    } ${active ? (group && open ? GROUP_ACTIVE : ACTIVE) : IDLE}`;

  const NavItem = ({ page, label, icon: Icon }: { page: Parameters<typeof openRootPage>[0]; label: string; icon: LucideIcon }) => {
    const active = activePage === page;
    return (
      <button onClick={() => openRootPage(page)} title={label} className={itemClass(active)}>
        <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
        {open && <span className="truncate">{label}</span>}
      </button>
    );
  };

  const SubItem = ({ active, label, icon: Icon, onClick }: { active: boolean; label: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void }) => (
    <button
      onClick={onClick}
      title={label}
      className={`relative w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${active ? SUB_ACTIVE : IDLE}`}
    >
      {active && <span className="absolute -left-[11px] top-1.5 bottom-1.5 w-[2px] rounded bg-[#006B81]" />}
      <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#006B81]' : 'text-slate-400'}`} />
      <span className="truncate">{label}</span>
    </button>
  );

  const SectionLabel = ({ children }: { children: React.ReactNode }) =>
    open ? (
      <p className="px-3 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{children}</p>
    ) : (
      <div className="mx-3 my-3 h-px bg-slate-200" />
    );

  return (
    <aside
      onMouseLeave={() => setHoverOpen(false)}
      className={`fixed top-0 left-0 bottom-0 h-screen z-[45] flex flex-col justify-between transition-[width,box-shadow] duration-200 ease-in-out bg-gradient-to-b from-white to-slate-50 text-slate-700 select-none will-change-[width] border-r border-slate-200 overflow-y-auto overflow-x-hidden [scrollbar-width:none] ${
        open ? 'w-60' : 'w-16'
      } ${collapsed && hoverOpen ? 'shadow-xl' : ''}`}
    >
      {/* Top Section: Branding & Navigation */}
      <div>
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-slate-200 bg-white ${
            open ? 'justify-between gap-1 pl-3 pr-2' : 'justify-center px-0'
          }`}
        >
          {open ? (
            <>
              {/* Click the company name / logo to refresh the whole site.
                  While hover-opened from the collapsed logo, a click keeps the sidebar open instead. */}
              <button
                type="button"
                onClick={() => {
                  if (collapsed) {
                    onToggleCollapse();
                    setHoverOpen(false);
                  } else {
                    window.location.reload();
                  }
                }}
                title={collapsed ? 'Keep sidebar open' : 'Refresh'}
                className="flex items-center gap-2 min-w-0 overflow-hidden cursor-pointer rounded-md hover:opacity-80 transition-opacity"
              >
                <BrandLogo size={28} className="drop-shadow-sm shrink-0" />
                <span className="font-extrabold text-slate-900 text-[16px] tracking-tight leading-none whitespace-nowrap">
                  Tactive Support
                </span>
              </button>
              <button
                onClick={() => {
                  onToggleCollapse();
                  setHoverOpen(false);
                }}
                aria-label={collapsed ? 'Keep sidebar open' : 'Collapse sidebar'}
                title={collapsed ? 'Keep sidebar open' : 'Collapse sidebar'}
                className="flex w-7 h-7 rounded-md border border-transparent hover:border-slate-200 hover:bg-slate-50 text-slate-400 hover:text-slate-700 items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
              </button>
            </>
          ) : (
            <button
              onClick={onToggleCollapse}
              onMouseEnter={() => setHoverOpen(true)}
              aria-label="Expand sidebar"
              className="rounded-[10px] hover:opacity-90 transition-opacity cursor-pointer"
            >
              <BrandLogo size={34} className="drop-shadow-sm" />
            </button>
          )}
        </div>

        <SectionLabel>Navigation</SectionLabel>

        {/* Navigation Items */}
        <nav className="space-y-0.5 px-2.5">
          <NavItem page="dashboard" label="Dashboard" icon={LayoutDashboard} />
          <NavItem page="reopen-status" label="Reopen Status" icon={RotateCcw} />
          <NavItem page="temp-sol-analysis" label="Temp Sol Analysis" icon={Timer} />
          <NavItem page="temp-sol-registry" label="Client-wise Registry" icon={ClipboardList} />

          {/* Escalations */}
          <div>
            <button
              onClick={() => handleGroupToggle(setEscalationExpanded)}
              title="Escalation Dashboard"
              className={`${itemClass(isEscalationActive, true)} ${open ? 'justify-between' : ''}`}
            >
              <span className={`flex items-center min-w-0 ${open ? 'gap-2.5' : 'justify-center'}`}>
                <TrendingUp className={`w-4 h-4 shrink-0 ${isEscalationActive ? (open ? 'text-[#006B81]' : 'text-white') : 'text-slate-400'}`} />
                {open && <span className="truncate">Escalations</span>}
              </span>
              {open && (
                <span className="text-slate-400">
                  {escalationExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </span>
              )}
            </button>

            {open && escalationExpanded && (
              <div className="ml-5 pl-2.5 mt-0.5 mb-1 space-y-0.5 border-l border-slate-200">
                <SubItem
                  active={activePage === 'escalation-wednesday' || activePage === 'escalation-dashboard'}
                  label="Wednesday"
                  icon={Calendar}
                  onClick={() => openRootPage('escalation-wednesday')}
                />
                <SubItem
                  active={activePage === 'escalation-friday'}
                  label="Friday"
                  icon={Calendar}
                  onClick={() => openRootPage('escalation-friday')}
                />
              </div>
            )}
          </div>

          <NavItem page="overdue-tickets" label="Overdue Tickets" icon={AlertTriangle} />
          <NavItem page="target-dates" label="Target Date Management" icon={Calendar} />
        </nav>

        {/* Support Review – separate section with its screens as a sub-menu */}
        <SectionLabel>Review Dashboard</SectionLabel>
        <nav className="space-y-0.5 px-2.5 pb-3">
          <button
            onClick={() => handleGroupToggle(setReviewExpanded, () => openRootPage('support-review'))}
            title="Support Review"
            className={`${itemClass(isReviewActive, true)} ${open ? 'justify-between' : ''}`}
          >
            <span className={`flex items-center min-w-0 ${open ? 'gap-2.5' : 'justify-center'}`}>
              <BarChart3 className={`w-4 h-4 shrink-0 ${isReviewActive ? (open ? 'text-[#006B81]' : 'text-white') : 'text-slate-400'}`} />
              {open && <span className="truncate">Support Review</span>}
            </span>
            {open && (
              <span className="text-slate-400">
                {reviewExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </span>
            )}
          </button>

          {open && reviewExpanded && (
            <div className="ml-5 pl-2.5 mt-0.5 space-y-0.5 border-l border-slate-200">
              {SR_NAV_ITEMS.map(({ id, label, icon }) => (
                <SubItem
                  key={id}
                  active={isReviewActive && reviewTab === id}
                  label={label}
                  icon={icon}
                  onClick={() => openReviewScreen(id)}
                />
              ))}
            </div>
          )}
        </nav>
      </div>

      {/* Bottom Footer Section */}
      <div className={`px-3 py-2.5 border-t border-slate-200 ${open ? '' : 'flex justify-center'}`}>
        {open ? (
          <div className="flex items-center justify-between text-[11px] px-1">
            <span className="font-semibold text-slate-500">Tactive Portal</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">v1.2</span>
          </div>
        ) : (
          <span className="text-[10px] text-slate-400">v1.2</span>
        )}
      </div>
    </aside>
  );
};
