import React from 'react';
import {
  X,
  Calendar,
  AlertCircle,
  Code,
  CheckSquare,
  Package,
  Layers,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { formatDateToDisplay, parseDateToMidnight } from '../utils/excelParser';

function formatRawFieldValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  const str = String(val).trim();
  if (!str) return '—';
  const lowerKey = key.toLowerCase();
  const isDateKey = lowerKey.includes('date') || lowerKey.includes('parsed');
  const num = Number(str);
  if (!isNaN(num) && num >= 35000 && num <= 70000 && (isDateKey || /^\d{5}(\.\d+)?$/.test(str))) {
    const parsed = parseDateToMidnight(num);
    if (parsed) return formatDateToDisplay(parsed);
  }
  return str;
}

export const TicketDetailDrawer: React.FC = () => {
  const { selectedTicket, setSelectedTicket, rawHeaders } = useTickets();

  if (!selectedTicket) return null;

  const t = selectedTicket;

  // Find unmapped columns from rawRow that are not already explicitly displayed in the 5 main sections
  const standardKnownKeys = new Set([
    'ticket no', 'ticket id', 'ticket #', 'ticket number', 'id',
    'raised date', 'created date', 'date raised',
    'priority', 'severity',
    'department', 'dept',
    'assigned department', 'assigned dept',
    'client', 'client name', 'customer',
    'module', 'application', 'component',
    'support resource', 'assigned to', 'owner',
    'ticket status', 'status',
    'ticket details', 'description', 'summary',
    'temporary solution', 'temp solution', 'workaround',
    'reopened',
    'dev target date', 'dev revised date', 'qa target date', 'qa revised date',
  ]);

  const extraEntries: Array<{ label: string; value: string }> = [];
  if (t.rawRow) {
    Object.entries(t.rawRow).forEach(([key, val]) => {
      const lower = key.toLowerCase().replace(/[\s\-_]+/g, ' ').trim();
      if (!standardKnownKeys.has(lower) && val !== null && val !== undefined && val !== '') {
        extraEntries.push({
          label: key,
          value: formatRawFieldValue(key, val),
        });
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col justify-between border-l border-slate-200 animate-slideLeft">
        {/* Drawer Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#1D63ED] flex items-center justify-center font-bold text-sm">
              #{t.ticketNo.replace(/\D/g, '').slice(-3) || '001'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{t.ticketNo}</h2>
                <StatusBadge status={t.status} />
                <PriorityBadge priority={t.priority} />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Client: <span className="font-medium text-slate-700">{t.client}</span> • Module:{' '}
                <span className="font-medium text-slate-700">{t.module}</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedTicket(null)}
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
          {/* Section 1: Basic Information */}
          <div className="rounded-2xl border border-slate-200/80 p-5 bg-white shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900 pb-2 border-b border-slate-100">
              <AlertCircle className="w-4 h-4 text-[#006B81]" />
              <span>1. Basic Information</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Ticket Number</span>
                <span className="font-semibold text-slate-800">{t.ticketNo}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Raised Date</span>
                <span className="font-medium text-slate-800 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {t.raisedDateFormatted}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Priority / Priority Type</span>
                <PriorityBadge priority={t.priority} />
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Status</span>
                <StatusBadge status={t.status} />
              </div>
            </div>
            {t.details && (
              <div className="pt-2">
                <span className="text-slate-400 text-xs block mb-1">Issue Details</span>
                <div className="p-3 rounded-xl bg-slate-50 text-slate-700 text-xs leading-relaxed border border-slate-100">
                  {t.details}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Support Information */}
          <div className="rounded-2xl border border-slate-200/80 p-5 bg-white shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900 pb-2 border-b border-slate-100">
              <Layers className="w-4 h-4 text-[#006B81]" />
              <span>2. Support Information</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Department</span>
                <span className="font-medium text-slate-800">{t.department}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Assigned Department</span>
                <span className="font-medium text-slate-800">{t.assignedDepartment}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Support Resource</span>
                <span className="font-medium text-slate-800">{t.supportResource}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Reopened</span>
                <span className="font-medium text-slate-800">{t.reopened}</span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Live Stoppage</span>
                <span className={`font-semibold ${t.isLiveStoppage ? 'text-slate-900' : 'text-slate-700'}`}>
                  {t.isLiveStoppage ? 'Yes (Live Stoppage)' : 'No'}
                </span>
              </div>
            </div>
            {t.temporarySolution && (
              <div className="pt-2">
                <span className="text-slate-400 text-xs block mb-1">Temporary Solution / Workaround</span>
                <div className="p-3 rounded-xl bg-[#E6F3F6] text-slate-900 text-xs leading-relaxed border border-[#006B81]/20 font-medium">
                  {t.temporarySolution}
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Development Information */}
          <div className="rounded-2xl border border-slate-200/80 p-5 bg-white shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900 pb-2 border-b border-slate-100">
              <Code className="w-4 h-4 text-[#006B81]" />
              <span>3. Development Information</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Dev Target Date</span>
                <span className="font-medium text-slate-800">
                  {formatDateToDisplay(t.devTargetDate)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Dev Revised Date</span>
                <span className="font-medium text-slate-800">
                  {t.devRevisedDate ? (
                    <span className="text-[#006B81] font-semibold">
                      {formatDateToDisplay(t.devRevisedDate)} (Revised)
                    </span>
                  ) : (
                    '—'
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Dev Lead</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['Dev Lead'] || '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Developer Assigned</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['Developer Assigned'] || '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Dev Start Date</span>
                <span className="font-medium text-slate-800">
                  {formatRawFieldValue('Dev Start Date', t.rawRow['Dev Start Date'])}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Dev Completion Date</span>
                <span className="font-medium text-slate-800">
                  {formatRawFieldValue('Dev Completion Date', t.rawRow['Dev Completion Date'])}
                </span>
              </div>
            </div>
          </div>

          {/* Section 4: QA Information */}
          <div className="rounded-2xl border border-slate-200/80 p-5 bg-white shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900 pb-2 border-b border-slate-100">
              <CheckSquare className="w-4 h-4 text-[#006B81]" />
              <span>4. QA Information</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">QA Target Date</span>
                <span className="font-medium text-slate-800">
                  {formatDateToDisplay(t.qaTargetDate)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">QA Revised Date</span>
                <span className="font-medium text-slate-800">
                  {t.qaRevisedDate ? (
                    <span className="text-[#006B81] font-semibold">
                      {formatDateToDisplay(t.qaRevisedDate)} (Revised)
                    </span>
                  ) : (
                    '—'
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">QA Lead</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['QA Lead'] || '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">QA Tester</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['QA Tester'] || '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">QA Start Date</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['QA Start Date'] || '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">UAT Status</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['UAT Status'] || '—')}
                </span>
              </div>
            </div>
          </div>

          {/* Section 5: Release & Tracking Information */}
          <div className="rounded-2xl border border-slate-200/80 p-5 bg-white shadow-sm space-y-3">
            <div className="flex items-center gap-2 font-semibold text-slate-900 pb-2 border-b border-slate-100">
              <Package className="w-4 h-4 text-[#006B81]" />
              <span>5. Release & Tracking Information</span>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block mb-0.5">Release Version</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['Release Version'] || '—')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Deployed Date</span>
                <span className="font-medium text-slate-800">
                  {formatRawFieldValue('Deployed Date', t.rawRow['Deployed Date'])}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Closure Date</span>
                <span className="font-medium text-slate-800">
                  {formatRawFieldValue('Closure Date', t.rawRow['Closure Date'])}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block mb-0.5">Root Cause</span>
                <span className="font-medium text-slate-800">
                  {String(t.rawRow['Root Cause'] || '—')}
                </span>
              </div>
            </div>
            {Boolean(t.rawRow['Resolution Summary']) && (
              <div className="pt-2">
                <span className="text-slate-400 text-xs block mb-1">Resolution Summary</span>
                <div className="p-3 rounded-xl bg-[#E6F3F6] text-slate-900 text-xs leading-relaxed border border-[#006B81]/20">
                  {String(t.rawRow['Resolution Summary'])}
                </div>
              </div>
            )}

            {/* Extra Unmapped Columns */}
            {extraEntries.length > 0 && (
              <div className="pt-4 border-t border-slate-100 mt-4">
                <span className="text-xs font-semibold text-slate-600 block mb-2">
                  Additional Sheet Columns ({extraEntries.length})
                </span>
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {extraEntries.map(e => (
                    <div key={e.label} className="truncate">
                      <span className="text-slate-400 block text-[11px] truncate">{e.label}</span>
                      <span className="font-medium text-slate-800 truncate block">{e.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button
            onClick={() => setSelectedTicket(null)}
            className="px-5 py-2 rounded-xl text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
};
