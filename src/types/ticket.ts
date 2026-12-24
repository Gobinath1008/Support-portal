export interface TargetDateAuditEntry {
  id: string;
  field: string;
  fieldLabel: string;
  oldValue: string | null;
  newValue: string | null;
  updatedBy: string;
  team: 'Dev' | 'QA' | 'Support' | 'Admin';
  timestamp: string;
}

export interface TicketTargetDates {
  dev1TargetDate: Date | null;
  dev1RevisedDate: Date | null;
  dev2TargetDate: Date | null;
  dev2RevisedDate: Date | null;
  qa1TargetDate: Date | null;
  qa1RevisedDate: Date | null;
  qa2TargetDate: Date | null;
  qa2RevisedDate: Date | null;
  frozenFields: Record<string, boolean>; // e.g. { dev1TargetDate: true }
  frozenBy: Record<string, string>; // e.g. { dev1TargetDate: 'Karthik (Dev)' }
  history: TargetDateAuditEntry[];
}

export interface Ticket {
  slNo?: string | number;
  ticketNo: string;
  raisedDate: Date | null;
  raisedDateFormatted: string;
  priorityDate?: Date | null;
  publishDate?: Date | null;
  fromTicketsDetails?: boolean;
  priority: string;
  priorityType: string;
  iopCode?: string;
  nature?: string;
  rootcauseReason?: string;
  department: string;
  assignedDepartment: string;
  client: string;
  module: string;
  supportResource: string;
  supActionTakenTime?: string;
  status: string;
  ticketStatus?: string;
  details: string;
  temporarySolution: string;
  reopened: string;
  liveStoppage: string;
  isLiveStoppage: boolean;
  devTargetDate: Date | null;
  devRevisedDate: Date | null;
  qaTargetDate: Date | null;
  qaRevisedDate: Date | null;
  // Specific milestone dates for Target Date Management
  dev1TargetDate: Date | null;
  dev1RevisedDate: Date | null;
  dev2TargetDate: Date | null;
  dev2RevisedDate: Date | null;
  qa1TargetDate: Date | null;
  qa1RevisedDate: Date | null;
  qa2TargetDate: Date | null;
  qa2RevisedDate: Date | null;
  targetDatesMeta?: TicketTargetDates;
  rawRow: Record<string, unknown>;
  lastUpdatedFormatted?: string; // 'Last Updated Date' (display format, e.g. 14 Aug 2025)
  closedDateYMD?: string; // 'Closed Date' column as YYYY-MM-DD (kept even when rawRow is stripped)
  releasedDateYMD?: string; // 'Released Date' column (Support Analysis) as YYYY-MM-DD
}

export interface AgingBucket {
  label: string;
  minDays: number;
  maxDays: number | null;
  count: number;
  sharePercent: number;
  primaryDepartment: string;
  color: string;
  tickets: Array<Ticket & { daysPending: number }>;
  scopeLabel?: string;
  titleOverride?: string; // full modal title (used by non-aging drill-downs, e.g. Previous Week) // e.g. 'Support Team', 'All Departments', 'Development'
  dateWise?: { from: string; to: string }; // show date-wise cards (YYYY-MM-DD range) before the ticket table
}

export interface OverdueRecord {
  ticket: Ticket;
  milestoneType: 'Development' | 'QA';
  originalTargetDate: Date | null;
  revisedDate: Date | null;
  applicableDate: Date | null;
  isRevised: boolean;
  daysOverdue: number;
}

export interface FileMeta {
  fileName: string;
  fileSize: number;
  recordCount: number;
  uploadedAt: Date;
  sheetName: string;
}

export interface ValidationResult {
  isValid: boolean;
  error?: string;
  warnings: string[];
  tickets: Ticket[];
  fileMeta?: FileMeta;
  rawHeaders: string[];
  hasTicketsDetails?: boolean;
  isAuditLogOnly?: boolean;
  auditEntries?: Array<TargetDateAuditEntry & { ticketNo: string }>;
  excludedTicketNos?: string[];
  dailyReportTickets?: Ticket[];
  allSupportTickets?: Ticket[];
  ticketsDetailsAll?: Ticket[];
}

export interface FilterState {
  search: string;
  priority: string;
  department: string;
  assignedDepartment: string;
  client: string;
  module: string;
  status: string;
  ticketStatus: string;
  supportResource: string;
  fromDate: string;
  toDate: string;
}

export type PageId =
  | 'dashboard'
  | 'temp-sol-registry'
  | 'reopen-status'
  | 'temp-sol-analysis'
  | 'escalation-dashboard'
  | 'escalation-wednesday'
  | 'escalation-friday'
  | 'overdue-tickets'
  | 'all-tickets'
  | 'daily-reports'
  | 'live-monitoring'
  | 'target-dates'
  | 'ticket-list'
  | 'support-review';
