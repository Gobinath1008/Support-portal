import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  LayoutDashboard,
  AlertTriangle,
  ArrowRightLeft,
  BarChart3,
  CalendarClock,
  ChevronDown,
  ClipboardList,
  LucideIcon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Timer,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useTickets } from '../context/TicketContext';
import { NAV_ITEMS as SR_NAV_ITEMS, useSupportReviewTab, setSupportReviewTab } from '../support-review/navStore';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

type RootPage = Parameters<ReturnType<typeof useTickets>['openRootPage']>[0];
type Group = 'escalations' | 'review';

const VERSION = '1.2';

const TICKET_ITEMS: { page: RootPage; label: string; icon: LucideIcon }[] = [
  { page: 'dashboard', label: 'Summary Overview', icon: LayoutDashboard },
  { page: 'reopen-status', label: 'Reopen Summary', icon: RotateCcw },
  { page: 'temp-sol-analysis', label: 'Temp Sol Analysis', icon: Timer },
  { page: 'temp-sol-registry', label: 'Client-wise Registry', icon: ClipboardList },
  { page: 'support-tat', label: 'Support Live Stoppage TAT', icon: ArrowRightLeft },
  { page: 'target-dates', label: 'Target Date Management', icon: CalendarClock },
];

// Opened from the Dashboard cards: Dashboard stays highlighted
const DASHBOARD_PAGES: string[] = ['all-tickets', 'daily-reports', 'live-monitoring'];

const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60';
// Dark look
const L = {
  aside: 'bg-[#0F2530] border-[#0F2530]', line: 'border-white/10', rule: 'bg-white/10', brand: 'text-white', tool: 'text-slate-400 hover:bg-white/10 hover:text-white',
  section: 'text-slate-400', active: 'bg-[#0B7C94] text-white font-semibold', idle: 'text-slate-300 font-medium hover:bg-white/[0.07] hover:text-white',
  groupOpen: 'text-white font-semibold hover:bg-white/[0.07]', icon: 'text-slate-400 group-hover:text-slate-200', iconOn: 'text-white',
  sub: 'bg-white/10 text-white font-semibold', mark: 'bg-[#3CC3DC]', foot: 'text-slate-400',
};

// The parts below stay outside Sidebar: defined inside it, React makes the whole menu again on every click
// and the menu's scroll jumps back to the top.

const SectionLabel = ({ open, children }: { open: boolean; children: React.ReactNode }) =>
  open ? (
    <p className={`px-3 pt-4 pb-1.5 text-[11px] font-semibold ${L.section}`}>{children}</p>
  ) : (
    <div className={`mx-3 my-2.5 h-px ${L.rule}`} />
  );

/** Top-level row: a page, or a group when `expanded` is given. */
const MenuRow = ({
  open,
  active,
  label,
  icon: Icon,
  expanded,
  onClick,
}: {
  open: boolean;
  active: boolean;
  label: string;
  icon: LucideIcon;
  expanded?: boolean;
  onClick: () => void;
}) => {
  const isGroup = expanded !== undefined;
  // An open group is only coloured: the highlighted row is the page chosen inside it
  const inside = isGroup && open && expanded;
  const look = inside ? L.groupOpen : active ? L.active : L.idle;
  return (
    <button
      type="button"
      onClick={onClick}
      title={open ? undefined : label}
      aria-label={label}
      aria-current={active && !isGroup ? 'page' : undefined}
      aria-expanded={isGroup ? open && expanded : undefined}
      className={`group relative flex items-center rounded-lg text-[13px] cursor-pointer ${FOCUS} ${
        open ? 'w-full h-9 gap-2 px-2.5 text-left' : 'w-10 h-10 mx-auto justify-center'
      } ${look}`}
    >
      <Icon className={`w-[18px] h-[18px] shrink-0 ${active && !inside ? L.iconOn : inside ? 'text-current' : L.icon}`} />
      {open && <span className="flex-1 min-w-0 truncate">{label}</span>}
      {open && isGroup && (
        <ChevronDown className={`w-4 h-4 shrink-0 opacity-60 transition-transform ${expanded ? '' : '-rotate-90'}`} />
      )}
    </button>
  );
};

const SubMenu = ({ children }: { children: React.ReactNode }) => (
  <div className={`ml-[19px] my-1 pl-2.5 border-l space-y-0.5 ${L.line}`}>{children}</div>
);

const SubRow = ({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`relative w-full h-8 flex items-center px-2 rounded-md text-xs text-left cursor-pointer ${FOCUS} ${
      active ? L.sub : L.idle
    }`}
  >
    {active && <span className={`absolute -left-[11.5px] inset-y-1.5 w-0.5 rounded-full ${L.mark}`} />}
    <span className="truncate">{label}</span>
  </button>
);

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { activePage, openRootPage } = useTickets();
  const reviewTab = useSupportReviewTab();
  // One group open at a time keeps the menu short; closed when the site loads
  const [group, setGroup] = useState<Group | null>(null);
  // Collapsed sidebar: hovering the logo opens it over the page until the mouse leaves
  const [hoverOpen, setHoverOpen] = useState<boolean>(false);
  const open = !collapsed || hoverOpen;

  // The clicked row is coloured first and the page opens right after that is on the screen.
  // Together, the colour would wait until the whole page is ready.
  const [clicked, setClicked] = useState<string | null>(null);
  const lastClick = useRef(0);
  useEffect(() => () => void lastClick.current++, []);
  const go = (row: string, openPage: () => void) => {
    const click = ++lastClick.current;
    flushSync(() => setClicked(row));
    // Next frame draws the colour, the timer after it opens the page. Only the last of quick clicks opens.
    requestAnimationFrame(() =>
      setTimeout(() => {
        if (click !== lastClick.current) return;
        openPage();
        setClicked(null);
      })
    );
  };

  const current = clicked ?? (activePage === 'support-review' ? `review:${reviewTab}` : activePage);
  const isReview = current.startsWith('review:');
  const isWednesday = current === 'escalation-wednesday' || current === 'escalation-dashboard';
  const isFriday = current === 'escalation-friday';

  // Collapsed: a group icon opens the sidebar with that group open
  const toggleGroup = (name: Group) => {
    if (open) {
      setGroup(prev => (prev === name ? null : name));
      return;
    }
    onToggleCollapse();
    setGroup(name);
    if (name === 'review') openRootPage('support-review');
  };

  const openReviewScreen = (id: string) => {
    setSupportReviewTab(id);
    if (activePage !== 'support-review') openRootPage('support-review');
    window.scrollTo({ top: 0 });
  };

  const toggleCollapse = () => {
    onToggleCollapse();
    setHoverOpen(false);
  };

  return (
    <aside
      onMouseLeave={() => setHoverOpen(false)}
      className={`fixed inset-y-0 left-0 h-screen z-[45] flex flex-col overflow-hidden border-r select-none ${L.aside} transition-[width,box-shadow] duration-200 ease-in-out will-change-[width] ${
        open ? 'w-64' : 'w-16'
      } ${collapsed && hoverOpen ? 'shadow-xl' : ''}`}
    >
      {/* Brand (stays in place) */}
      <div className={`h-14 shrink-0 flex items-center border-b ${L.line} ${open ? 'justify-between gap-1 pl-4 pr-2.5' : 'justify-center'}`}>
        {open ? (
          <>
            {/* Click the company name / logo to refresh the whole site.
                While hover-opened from the collapsed logo, a click keeps the sidebar open instead. */}
            <button
              type="button"
              onClick={() => (collapsed ? toggleCollapse() : window.location.reload())}
              title={collapsed ? 'Keep sidebar open' : 'Refresh'}
              className={`flex items-center gap-2.5 min-w-0 rounded-md hover:opacity-80 transition-opacity cursor-pointer ${FOCUS}`}
            >
              <BrandLogo size={28} className="shrink-0" />
              <span className={`font-bold text-base tracking-tight leading-none whitespace-nowrap ${L.brand}`}>Tactive Support</span>
            </button>
            <button
              type="button"
              onClick={toggleCollapse}
              aria-label={collapsed ? 'Keep sidebar open' : 'Collapse sidebar'}
              title={collapsed ? 'Keep sidebar open' : 'Collapse sidebar'}
              className={`flex w-8 h-8 shrink-0 items-center justify-center rounded-md transition-colors cursor-pointer ${L.tool} ${FOCUS}`}
            >
              {collapsed ? <PanelLeftOpen className="w-[18px] h-[18px]" /> : <PanelLeftClose className="w-[18px] h-[18px]" />}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            onMouseEnter={() => setHoverOpen(true)}
            aria-label="Expand sidebar"
            className={`rounded-[10px] hover:opacity-90 transition-opacity cursor-pointer ${FOCUS}`}
          >
            <BrandLogo size={34} />
          </button>
        )}
      </div>

      {/* Menu: only this part scrolls */}
      <nav aria-label="Main menu" className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] px-2.5 pb-3">
        {open ? <SectionLabel open>Tickets</SectionLabel> : <div className="h-3" />}
        <div className="space-y-0.5">
          {TICKET_ITEMS.map(({ page, label, icon }) => (
            <MenuRow key={page} open={open} active={current === page || (page === 'dashboard' && DASHBOARD_PAGES.includes(current))} label={label} icon={icon} onClick={() => go(page, () => openRootPage(page))} />
          ))}
          <MenuRow
            open={open}
            active={isWednesday || isFriday}
            label="Escalations"
            icon={AlertTriangle}
            expanded={group === 'escalations'}
            onClick={() => toggleGroup('escalations')}
          />
          {open && group === 'escalations' && (
            <SubMenu>
              <SubRow active={isWednesday} label="Wednesday" onClick={() => go('escalation-wednesday', () => openRootPage('escalation-wednesday'))} />
              <SubRow active={isFriday} label="Friday" onClick={() => go('escalation-friday', () => openRootPage('escalation-friday'))} />
            </SubMenu>
          )}
        </div>

        <SectionLabel open={open}>Reviews</SectionLabel>
        <div className="space-y-0.5">
          <MenuRow
            open={open}
            active={isReview}
            label="Support Review"
            icon={BarChart3}
            expanded={group === 'review'}
            onClick={() => toggleGroup('review')}
          />
          {open && group === 'review' && (
            <SubMenu>
              {SR_NAV_ITEMS.map(({ id, label }) => (
                <SubRow key={id} active={current === `review:${id}`} label={label} onClick={() => go(`review:${id}`, () => openReviewScreen(id))} />
              ))}
            </SubMenu>
          )}
        </div>
      </nav>

      {/* Footer (stays in place) */}
      <div
        title={`Support Portal, version ${VERSION}`}
        className={`shrink-0 h-10 flex items-center border-t text-[11px] whitespace-nowrap ${L.line} ${L.foot} ${
          open ? 'justify-between px-5' : 'justify-center'
        }`}
      >
        {open && <span>© {new Date().getFullYear()} Tactive</span>}
        <span>{open ? `Version ${VERSION}` : VERSION}</span>
      </div>
    </aside>
  );
};
