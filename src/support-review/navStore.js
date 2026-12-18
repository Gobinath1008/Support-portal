// Which Support Review screen is open. Shared between the main portal sidebar
// (Support Review sub-menu) and the Support Review page.
import { useSyncExternalStore } from 'react';
import {
  BarChart3,
  TrendingUp,
  PackageCheck,
  FileText,
  GitCompare,
  CalendarCheck,
  Layers,
  Users,
} from 'lucide-react';

export const NAV_ITEMS = [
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

let currentTab = 'defect-summary';
const listeners = new Set();

export function getSupportReviewTab() {
  return currentTab;
}

export function setSupportReviewTab(id) {
  if (id === currentTab) return;
  currentTab = id;
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSupportReviewTab() {
  return useSyncExternalStore(subscribe, getSupportReviewTab);
}
