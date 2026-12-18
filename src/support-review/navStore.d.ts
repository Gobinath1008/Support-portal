import type { ComponentType } from 'react';
export interface SupportReviewNavItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  filterKey?: string;
  showBadge?: boolean;
}
export declare const NAV_ITEMS: SupportReviewNavItem[];
export declare function getSupportReviewTab(): string;
export declare function setSupportReviewTab(id: string): void;
export declare function useSupportReviewTab(): string;
