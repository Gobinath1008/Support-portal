import * as XLSX from 'xlsx';
import { Ticket, OverdueRecord } from '../types/ticket';
import { formatDateToYMD } from './excelParser';

function downloadWorkbook(workbook: XLSX.WorkBook, fileName: string) {
  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTicketsToExcel(tickets: Ticket[], rawHeaders: string[], baseFileName: string) {
  // If we have rawHeaders, preserve exact original column structure and data
  let rows: Array<Record<string, unknown>> = [];

  if (rawHeaders && rawHeaders.length > 0) {
    rows = tickets.map(t => {
      const row: Record<string, unknown> = {};
      rawHeaders.forEach(header => {
        row[header] = t.rawRow[header] ?? '';
      });
      return row;
    });
  } else {
    // Fallback to normalized fields
    rows = tickets.map(t => ({
      'Ticket No': t.ticketNo,
      'Raised Date': t.raisedDateFormatted,
      'Last Updated Date': t.lastUpdatedFormatted || '',
      'Priority': t.priority,
      'Department': t.department,
      'Assigned Department': t.assignedDepartment,
      'Client': t.client,
      'Module': t.module,
      'Support Resource': t.supportResource,
      'Ticket Status': t.status,
      'Ticket Details': t.details,
      'Temporary Solution': t.temporarySolution,
      'Reopened': t.reopened,
      'Dev Target Date': t.devTargetDate ? formatDateToYMD(t.devTargetDate) : '',
      'Dev Revised Date': t.devRevisedDate ? formatDateToYMD(t.devRevisedDate) : '',
      'QA Target Date': t.qaTargetDate ? formatDateToYMD(t.qaTargetDate) : '',
      'QA Revised Date': t.qaRevisedDate ? formatDateToYMD(t.qaRevisedDate) : '',
    }));
  }

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Tickets');
  downloadWorkbook(workbook, baseFileName);
}

export function exportDailyReportToExcel(tickets: Ticket[], dateLabel: string, rawHeaders: string[]) {
  exportTicketsToExcel(tickets, rawHeaders, `Daily_Report_${dateLabel.replace(/[\s\W]+/g, '_')}`);
}

export function exportOverdueReportToExcel(
  devOverdue: OverdueRecord[],
  qaOverdue: OverdueRecord[],
  rawHeaders: string[]
) {
  const workbook = XLSX.utils.book_new();

  const mapOverdueRows = (records: OverdueRecord[]) => {
    return records.map(r => {
      const row: Record<string, unknown> = {
        'Ticket No': r.ticket.ticketNo,
        'Client': r.ticket.client,
        'Department': r.ticket.department,
        'Module': r.ticket.module,
        'Milestone': r.milestoneType,
        'Target Date': r.originalTargetDate ? formatDateToYMD(r.originalTargetDate) : '—',
        'Revised Date': r.revisedDate ? formatDateToYMD(r.revisedDate) : '—',
        'Applicable Target Date': formatDateToYMD(r.applicableDate),
        'Is Revised': r.isRevised ? 'Yes' : 'No',
        'Days Overdue': r.daysOverdue,
        'Status': r.ticket.status,
        'Support Resource': r.ticket.supportResource,
      };

      // Also append extra original columns if available
      if (rawHeaders && rawHeaders.length > 0) {
        rawHeaders.forEach(h => {
          if (!row[h]) {
            row[h] = r.ticket.rawRow[h] ?? '';
          }
        });
      }
      return row;
    });
  };

  const devRows = mapOverdueRows(devOverdue);
  const qaRows = mapOverdueRows(qaOverdue);

  const wsDev = XLSX.utils.json_to_sheet(devRows.length > 0 ? devRows : [{ Notice: 'No Development Overdue tickets found.' }]);
  const wsQa = XLSX.utils.json_to_sheet(qaRows.length > 0 ? qaRows : [{ Notice: 'No QA Overdue tickets found.' }]);

  XLSX.utils.book_append_sheet(workbook, wsDev, 'Development Overdue');
  XLSX.utils.book_append_sheet(workbook, wsQa, 'QA Overdue');

  downloadWorkbook(workbook, `Overdue_Tickets_Report_${new Date().toISOString().split('T')[0]}`);
}

export function exportTargetDatesToExcel(tickets: Ticket[]) {
  const workbook = XLSX.utils.book_new();

  const auditRows: Array<Record<string, unknown>> = [];
  tickets.forEach(t => {
    const history = t.targetDatesMeta?.history || [];
    if (history.length > 0) {
      history.forEach(entry => {
        auditRows.push({
          'Audit ID': entry.id,
          'Ticket No': t.ticketNo,
          'Client': t.client,
          'Department': t.department,
          'Module': t.module,
          'Field Key': entry.field,
          'Milestone': entry.fieldLabel,
          'Team': entry.team,
          'Previous Value': entry.oldValue || 'Not Set',
          'Updated Target': entry.newValue || '',
          'Modified By': entry.updatedBy,
          'Date & Time': entry.timestamp,
        });
      });
    } else {
      // Also capture any committed milestone dates even if no audit entry exists yet
      const milestoneFields: Array<{ key: keyof Ticket; label: string }> = [
        { key: 'dev1TargetDate', label: 'Dev 1 Target Date' },
        { key: 'dev1RevisedDate', label: 'Dev 1 Revised Date' },
        { key: 'dev2TargetDate', label: 'Dev 2 Target Date' },
        { key: 'dev2RevisedDate', label: 'Dev 2 Revised Date' },
        { key: 'qa1TargetDate', label: 'QA 1 Target Date' },
        { key: 'qa1RevisedDate', label: 'QA 1 Revised Date' },
        { key: 'qa2TargetDate', label: 'QA 2 Target Date' },
        { key: 'qa2RevisedDate', label: 'QA 2 Revised Date' },
      ];
      milestoneFields.forEach(({ key, label }) => {
        const dt = t[key] as Date | null | undefined;
        if (dt) {
          auditRows.push({
            'Audit ID': `exp-${t.ticketNo}-${String(key)}`,
            'Ticket No': t.ticketNo,
            'Client': t.client,
            'Department': t.department,
            'Module': t.module,
            'Field Key': String(key),
            'Milestone': label,
            'Team': String(key).startsWith('qa') ? 'QA' : 'Dev',
            'Previous Value': 'Not Set',
            'Updated Target': formatDateToYMD(dt),
            'Modified By': t.targetDatesMeta?.frozenBy?.[String(key)] || 'System',
            'Date & Time': '',
          });
        }
      });
    }
  });

  const auditHeaders = [
    'Audit ID',
    'Ticket No',
    'Client',
    'Department',
    'Module',
    'Field Key',
    'Milestone',
    'Team',
    'Previous Value',
    'Updated Target',
    'Modified By',
    'Date & Time',
  ];

  const auditSheet =
    auditRows.length > 0
      ? XLSX.utils.json_to_sheet(auditRows, { header: auditHeaders })
      : XLSX.utils.aoa_to_sheet([auditHeaders]);

  XLSX.utils.book_append_sheet(workbook, auditSheet, 'Audit Log');

  downloadWorkbook(workbook, `Audit_Log_${formatDateToYMD(new Date())}`);
}

