export interface EscalationTicket {
  slNo?: number | string;
  region: string;
  ticketNo: string;
  client: string;
  type: string;
  priority: string;
  escalatedOn: string;
  ticketRaisedDate: string;
  description: string;
  responsibleTeam: string;
  currentDepartment: string;
  status: string;
  currentStatus: string;
  module: string;
  targetDate: string;
  costcenterTeamRemarks: string;
  operationsTeamRemarks: string;
  newTargetDate: string;
  // Live Synced fields from Main Dashboard
  action?: string;
  isMatchedWithMain?: boolean;
}

export type EscalationDay = 'wednesday' | 'friday';

export interface EscalationFileMeta {
  fileName: string;
  uploadedAt: string;
  recordCount: number;
  rawRecordCount?: number;
}
