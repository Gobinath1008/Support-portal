import * as XLSX from 'xlsx';
import { getTodayMidnight } from './ticketMetrics';

export const SAMPLE_37_HEADERS = [
  'Ticket No',
  'Raised Date',
  'Priority',
  'Department',
  'Assigned Department',
  'Client',
  'Module',
  'Support Resource',
  'Ticket Status',
  'Ticket Details',
  'Temp Sol Given',
  'Temporary Solution',
  'Reopened',
  'Live Stopage',
  'Dev Target Date',
  'Dev Revised Date',
  'QA Target Date',
  'QA Revised Date',
  'Reported By',
  'Contact Email',
  'Contact Phone',
  'Impact',
  'Urgency',
  'Category',
  'Sub Category',
  'Root Cause',
  'Resolution Summary',
  'Dev Lead',
  'Developer Assigned',
  'Dev Start Date',
  'Dev Completion Date',
  'QA Lead',
  'QA Tester',
  'QA Start Date',
  'QA Completion Date',
  'UAT Status',
  'Release Version',
  'Deployed Date',
  'Closure Date',
];

function formatDate(d: Date | null): string {
  if (!d) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(base: Date, days: number): Date {
  const res = new Date(base);
  res.setDate(base.getDate() + days);
  return res;
}

export function generateSampleExcelBlob(variant: 'A' | 'B' = 'A'): Blob {
  const today = getTodayMidnight();

  const departments = [
    'ERP Systems',
    'Core Banking',
    'Mobile App',
    'Billing & Invoicing',
    'Infrastructure',
    'Security Operations',
    'Customer Portal',
    'Data Analytics',
  ];

  const clients = [
    'Apex Financial Corp',
    'Global Health Systems',
    'Omni Logistics',
    'NextGen Retail',
    'Pacific Prime Bank',
    'Acuity Media',
    'Starlight Telecom',
  ];

  const modules = [
    'Payment Gateway',
    'User Authentication',
    'Order Processing',
    'Account Statements',
    'Inventory Sync',
    'Notification Engine',
    'API Microservice',
    'Reporting Hub',
  ];

  const engineers = [
    'Sarah Jenkins',
    'David Chen',
    'Priya Sharma',
    'Alexandre Dubois',
    'Marcus Vance',
    'Elena Rostova',
    'Vikram Patel',
    'Emily Zhao',
  ];

  const rows: Array<Record<string, string>> = [];
  const count = variant === 'A' ? 65 : 45;
  const prefix = variant === 'A' ? 'INC-80' : 'INC-90';

  for (let i = 1; i <= count; i++) {
    const ticketNo = `${prefix}${String(i).padStart(3, '0')}`;
    const dept = departments[i % departments.length];
    const client = clients[(i * 2) % clients.length];
    const module = modules[(i * 3) % modules.length];
    const engineer = engineers[(i * 4) % engineers.length];

    let daysAgo = 0;
    let status = 'In Progress';
    let priority = 'Medium';
    let tempSol = '';
    let reopened = 'No';
    let devTarget: Date | null = null;
    let devRevised: Date | null = null;
    let qaTarget: Date | null = null;
    let qaRevised: Date | null = null;
    let closureDate: Date | null = null;

    // Distribute tickets strategically to populate all aging buckets, overdue milestones, and daily reports
    if (i <= 4) {
      // Raised TODAY
      daysAgo = 0;
      status = i === 1 ? 'Open' : 'In Progress';
      priority = i === 1 ? 'Critical' : 'High';
      devTarget = addDays(today, 5);
      qaTarget = addDays(today, 10);
    } else if (i <= 9) {
      // Raised YESTERDAY (matches Dashboard "Yesterday Tickets" and Daily Reports "Yesterday")
      daysAgo = 1;
      status = 'In Progress';
      priority = i % 2 === 0 ? 'High' : 'Medium';
      if (i === 6) tempSol = 'Restarted cache pool & applied local connection bypass';
      devTarget = addDays(today, 4);
      qaTarget = addDays(today, 8);
    } else if (i <= 22) {
      // 0–10 Days bucket (e.g. 2 to 9 days ago)
      daysAgo = 2 + (i % 8);
      status = i % 3 === 0 ? 'Under Development' : i % 3 === 1 ? 'Under QA' : 'In Progress';
      priority = i % 2 === 0 ? 'Medium' : 'Low';
      if (i % 4 === 0) tempSol = 'Configured fallback payment route via Stripe';
      // Some overdue
      if (i === 11) {
        devTarget = addDays(today, -3); // Dev Overdue
      } else if (i === 13) {
        qaTarget = addDays(today, -2); // QA Overdue
      }
    } else if (i <= 36) {
      // 11–30 Days bucket (e.g. 12 to 28 days ago)
      daysAgo = 12 + (i % 17);
      status = i % 2 === 0 ? 'In Progress' : 'Pending';
      priority = i % 3 === 0 ? 'High' : 'Medium';
      if (i % 3 === 1) tempSol = 'Manual DB patch applied by DBA';
      if (i % 5 === 0) reopened = 'Yes';
      // Overdue with revised date
      if (i === 24) {
        devTarget = addDays(today, -8);
        devRevised = addDays(today, -2); // Still overdue after revision!
      } else if (i === 26) {
        devTarget = addDays(today, -10);
        devRevised = addDays(today, 6); // Not overdue anymore because revised is future
      } else if (i === 28) {
        qaTarget = addDays(today, -5); // QA overdue
      }
    } else if (i <= 50) {
      // 31–50 Days bucket (e.g. 32 to 48 days ago)
      daysAgo = 32 + (i % 17);
      status = i % 4 === 0 ? 'Under Development' : i % 4 === 1 ? 'Under QA' : 'In Progress';
      priority = i % 2 === 0 ? 'High' : 'Critical';
      if (i % 3 === 0) tempSol = 'Increased JVM heap size to prevent OOM';
      // Both Dev and QA overdue
      if (i === 38) {
        devTarget = addDays(today, -15);
        qaTarget = addDays(today, -7);
      } else if (i === 42) {
        devTarget = addDays(today, -20);
        devRevised = addDays(today, -4);
      }
    } else {
      // 50+ Days bucket (e.g. 52 to 90 days ago)
      daysAgo = 52 + (i % 38);
      // Let some be resolved/closed, others pending
      if (i % 4 === 0) {
        status = 'Resolved';
        closureDate = addDays(today, -10);
      } else if (i % 4 === 1) {
        status = 'Closed';
        closureDate = addDays(today, -5);
      } else {
        status = 'In Progress';
        priority = 'High';
        if (i % 2 === 0) tempSol = 'Legacy proxy script in place until v3.2 release';
        devTarget = addDays(today, -25);
      }
    }

    const raisedDate = addDays(today, -daysAgo);

    const finalPriority = (i === 1 || i === 8 || i === 15) ? 'Live Stopage' : priority;

    const row: Record<string, string> = {
      'Ticket No': ticketNo,
      'Raised Date': formatDate(raisedDate),
      'Priority': finalPriority,
      'Priority Type': finalPriority,
      'Department': dept,
      'Assigned Department': dept,
      'Client': client,
      'Module': module,
      'Support Resource': engineer,
      'Ticket Status': status,
      'Ticket Details': `Incident reported on ${module} for ${client}: performance degradation and intermittent 504 timeouts.`,
      'Temp Sol Given': tempSol ? 'Yes' : 'No',
      'Temporary Solution': tempSol,
      'Reopened': reopened,
      'Live Stopage': ((finalPriority === 'Live Stopage' || i % 5 === 0 || priority === 'Critical') && status !== 'Resolved' && status !== 'Closed') ? 'Yes' : 'No',
      'Dev Target Date': formatDate(devTarget),
      'Dev Revised Date': formatDate(devRevised),
      'QA Target Date': formatDate(qaTarget),
      'QA Revised Date': formatDate(qaRevised),
      'Reported By': `User ${i} (${client})`,
      'Contact Email': `contact${i}@${client.toLowerCase().replace(/[^a-z]/g, '')}.com`,
      'Contact Phone': `+1-555-${String(1000 + i)}`,
      'Impact': priority === 'Critical' ? 'High Impact' : 'Moderate Impact',
      'Urgency': priority === 'Critical' ? 'Urgent' : 'Normal',
      'Category': 'Application Bug',
      'Sub Category': 'Backend Integration',
      'Root Cause': daysAgo > 30 ? 'Connection pool exhaustion during peak load' : 'Investigating',
      'Resolution Summary': status === 'Resolved' || status === 'Closed' ? 'Applied hotfix v2.14.8 and updated DB pool size' : '',
      'Dev Lead': 'Michael Chang',
      'Developer Assigned': `Dev ${engineer.split(' ')[0]}`,
      'Dev Start Date': formatDate(addDays(raisedDate, 1)),
      'Dev Completion Date': status === 'Under QA' || status === 'Resolved' ? formatDate(addDays(raisedDate, 7)) : '',
      'QA Lead': 'Rebecca Taylor',
      'QA Tester': 'Kevin O’Connor',
      'QA Start Date': status === 'Under QA' || status === 'Resolved' ? formatDate(addDays(raisedDate, 8)) : '',
      'QA Completion Date': status === 'Resolved' ? formatDate(addDays(raisedDate, 12)) : '',
      'UAT Status': status === 'Resolved' ? 'Approved' : 'Pending',
      'Release Version': `v2.${10 + (i % 5)}`,
      'Deployed Date': status === 'Resolved' ? formatDate(addDays(raisedDate, 14)) : '',
      'Closure Date': formatDate(closureDate),
    };

    rows.push(row);
  }

  const worksheet = XLSX.utils.json_to_sheet(rows, { header: SAMPLE_37_HEADERS });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'IT_Tickets_Register');

  const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  return new Blob([wbout], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function downloadSampleExcel(variant: 'A' | 'B' = 'A') {
  const blob = generateSampleExcelBlob(variant);
  const fileName = variant === 'A' ? 'IT_Ticket_Register_Sample_A.xlsx' : 'IT_Ticket_Register_Sample_B.xlsx';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
