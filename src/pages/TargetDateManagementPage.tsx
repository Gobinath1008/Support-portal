import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';
import { useTickets } from '../context/TicketContext';
import { Ticket } from '../types/ticket';
import { formatDateToDisplay } from '../utils/excelParser';
import { StatusBadge } from '../components/StatusBadge';

type MilestoneField =
  | 'dev1TargetDate'
  | 'dev1RevisedDate'
  | 'dev2TargetDate'
  | 'dev2RevisedDate'
  | 'qa1TargetDate'
  | 'qa1RevisedDate'
  | 'qa2TargetDate'
  | 'qa2RevisedDate';

export const TargetDateManagementPage: React.FC = () => {
  const { tickets, setSelectedTicket } = useTickets();

  // Filters
  const [search, setSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('ALL');
  const [moduleFilter, setModuleFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [teamMilestoneFilter, setTeamMilestoneFilter] = useState<'ALL' | 'DevPending' | 'QAPending' | 'AllSet'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dateRangeError, setDateRangeError] = useState<string | null>(null);

  const tableContainerRef = useRef<HTMLDivElement>(null);

  const scrollHorizontally = (delta: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  const scrollToPosition = (left: number) => {
    if (tableContainerRef.current) {
      tableContainerRef.current.scrollTo({ left, behavior: 'smooth' });
    }
  };

  const scrollToTargetDates = () => {
    if (tableContainerRef.current) {
      const moduleCol = document.getElementById('target-dates-module-col');
      if (moduleCol) {
        const left = Math.max(0, moduleCol.offsetLeft - 200);
        tableContainerRef.current.scrollTo({ left, behavior: 'smooth' });
      } else {
        tableContainerRef.current.scrollTo({ left: 1100, behavior: 'smooth' });
      }
    }
  };

  const filterOptions = useMemo(() => {
    const clients = new Set<string>();
    const modules = new Set<string>();
    const departments = new Set<string>();
    tickets.forEach(t => {
      if (t.client) clients.add(t.client);
      if (t.module) modules.add(t.module);
      if (t.department) departments.add(t.department);
    });
    return {
      clients: Array.from(clients).sort(),
      modules: Array.from(modules).sort(),
      departments: Array.from(departments).sort(),
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    return tickets.filter(t => {
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matches =
          t.ticketNo.toLowerCase().includes(q) ||
          t.client.toLowerCase().includes(q) ||
          t.department.toLowerCase().includes(q) ||
          t.module.toLowerCase().includes(q) ||
          t.supportResource.toLowerCase().includes(q) ||
          t.details.toLowerCase().includes(q) ||
          t.status.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (clientFilter !== 'ALL' && t.client !== clientFilter) return false;
      if (moduleFilter !== 'ALL' && t.module !== moduleFilter) return false;
      if (departmentFilter !== 'ALL' && t.department !== departmentFilter) return false;

      if (teamMilestoneFilter === 'DevPending') {
        if (t.dev1TargetDate) return false;
      } else if (teamMilestoneFilter === 'QAPending') {
        if (t.qa1TargetDate) return false;
      } else if (teamMilestoneFilter === 'AllSet') {
        if (!t.dev1TargetDate || !t.qa1TargetDate) return false;
      }

      if (dateFrom && t.raisedDate) {
        const from = new Date(dateFrom);
        from.setHours(0, 0, 0, 0);
        if (t.raisedDate.getTime() < from.getTime()) return false;
      }
      if (dateTo && t.raisedDate) {
        const to = new Date(dateTo);
        to.setHours(23, 59, 59, 999);
        if (t.raisedDate.getTime() > to.getTime()) return false;
      }

      return true;
    });
  }, [tickets, search, clientFilter, moduleFilter, departmentFilter, teamMilestoneFilter, dateFrom, dateTo]);

  const hasActiveFilters = Boolean(
    search ||
      clientFilter !== 'ALL' ||
      moduleFilter !== 'ALL' ||
      departmentFilter !== 'ALL' ||
      teamMilestoneFilter !== 'ALL' ||
      dateFrom ||
      dateTo
  );

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Target Date Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            View committed Dev and QA milestone target dates across all active tickets.
          </p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-2.5 text-xs">
          <div className="sm:col-span-2 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search Ticket No, Client, Module, Details..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81]"
            />
          </div>

          <div>
            <select
              value={clientFilter}
              onChange={e => setClientFilter(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81] truncate"
            >
              <option value="ALL">All Clients ({filterOptions.clients.length})</option>
              {filterOptions.clients.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={moduleFilter}
              onChange={e => setModuleFilter(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81] truncate"
            >
              <option value="ALL">All Modules ({filterOptions.modules.length})</option>
              {filterOptions.modules.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={departmentFilter}
              onChange={e => setDepartmentFilter(e.target.value)}
              className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#006B81] truncate"
            >
              <option value="ALL">All Departments</option>
              {filterOptions.departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={teamMilestoneFilter}
              onChange={e => setTeamMilestoneFilter(e.target.value as any)}
              className="w-full h-9 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-[#006B81] truncate"
            >
              <option value="ALL">All Milestone States</option>
              <option value="DevPending">Dev Target Pending</option>
              <option value="QAPending">QA Target Pending</option>
              <option value="AllSet">All Milestones Set</option>
            </select>
          </div>

          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={e => {
                  const val = e.target.value;
                  if (val && dateTo && val > dateTo) {
                    setDateRangeError('From Date must be earlier than To Date');
                    return;
                  }
                  setDateRangeError(null);
                  setDateFrom(val);
                }}
                title="Raised Date From"
                className={`w-1/2 h-9 px-2 bg-white border rounded-lg text-[11px] text-slate-700 outline-none focus:border-[#006B81] ${
                  dateRangeError ? 'border-slate-900' : 'border-slate-200'
                }`}
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={e => {
                  const val = e.target.value;
                  if (val && dateFrom && val < dateFrom) {
                    setDateRangeError('To Date must be greater than From Date');
                    return;
                  }
                  setDateRangeError(null);
                  setDateTo(val);
                }}
                title="Raised Date To"
                className={`w-1/2 h-9 px-2 bg-white border rounded-lg text-[11px] text-slate-700 outline-none focus:border-[#006B81] ${
                  dateRangeError ? 'border-slate-900' : 'border-slate-200'
                }`}
              />
              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setSearch('');
                    setClientFilter('ALL');
                    setModuleFilter('ALL');
                    setDepartmentFilter('ALL');
                    setTeamMilestoneFilter('ALL');
                    setDateFrom('');
                    setDateTo('');
                    setDateRangeError(null);
                  }}
                  title="Reset all filters"
                  className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-medium text-xs flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {dateRangeError && (
              <p className="text-[10px] font-semibold text-slate-900 mt-1">{dateRangeError}</p>
            )}
          </div>
        </div>
      </div>

      {/* Main Target Dates Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
        <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-900">
              Target Milestones Matrix
            </span>
            <span className="text-[11px] text-slate-500 font-medium tabular-nums">
              ({filteredTickets.length} records)
            </span>
          </div>

          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 p-1 rounded-lg">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-2">
              Quick Scroll:
            </span>

            <button
              onClick={() => scrollToPosition(0)}
              title="Scroll to beginning"
              className="px-2 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-white transition-colors cursor-pointer"
            >
              Start
            </button>

            <button
              onClick={() => scrollHorizontally(-350)}
              title="Scroll left"
              className="p-1 rounded-md text-slate-600 hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={scrollToTargetDates}
              title="Jump directly to Target Dates"
              className="px-2.5 py-1 rounded-md text-xs font-semibold text-[#006B81] bg-[#E6F3F6] hover:bg-[#d6ebf0] transition-colors cursor-pointer flex items-center gap-1"
            >
              <span>Target Dates</span>
              <ArrowRight className="w-3 h-3" />
            </button>

            <button
              onClick={() => scrollHorizontally(350)}
              title="Scroll right"
              className="p-1 rounded-md text-slate-600 hover:bg-white transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={tableContainerRef}
          className="overflow-x-auto overflow-y-auto max-h-[70vh] scroll-smooth"
        >
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-900 text-slate-100 font-semibold text-xs sticky top-0 z-20">
              <tr>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap sticky left-0 z-30 bg-slate-900 min-w-[50px]">
                  Sl No
                </th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap sticky left-[50px] z-30 bg-slate-900 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.3)] min-w-[150px]">
                  Ticket No
                </th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Department</th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Raised Date</th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Support Resource</th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Sup Action Time</th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Ticket Status</th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap min-w-[200px]">Detail</th>
                <th className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Client</th>
                <th id="target-dates-module-col" className="py-3 px-3 border-r border-slate-800 whitespace-nowrap">Module</th>

                {/* Dev Target Milestones */}
                <th id="dev1-target-col" className="py-3 px-3 bg-[#006B81] text-white border-r border-[#005567] whitespace-nowrap text-center">
                  Dev 1 Target
                </th>
                <th className="py-3 px-3 bg-[#006B81] text-white border-r border-[#005567] whitespace-nowrap text-center">
                  Dev 1 Revised
                </th>
                <th className="py-3 px-3 bg-[#005567] text-slate-100 border-r border-[#004554] whitespace-nowrap text-center">
                  Dev 2 Target
                </th>
                <th className="py-3 px-3 bg-[#005567] text-slate-100 border-r border-[#004554] whitespace-nowrap text-center">
                  Dev 2 Revised
                </th>

                {/* QA Target Milestones */}
                <th className="py-3 px-3 bg-slate-800 text-white border-r border-slate-700 whitespace-nowrap text-center">
                  QA 1 Target
                </th>
                <th className="py-3 px-3 bg-slate-800 text-white border-r border-slate-700 whitespace-nowrap text-center">
                  QA 1 Revised
                </th>
                <th className="py-3 px-3 bg-slate-800 text-slate-200 border-r border-slate-700 whitespace-nowrap text-center">
                  QA 2 Target
                </th>
                <th className="py-3 px-3 bg-slate-800 text-slate-200 border-r border-slate-700 whitespace-nowrap text-center">
                  QA 2 Revised
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredTickets.map((t, idx) => {
                const renderDateCell = (
                  field: MilestoneField,
                  isDev: boolean
                ) => {
                  const val = t[field];

                  return (
                    <td
                      className={`py-2 px-2.5 text-center whitespace-nowrap border-r border-slate-200 ${
                        isDev ? 'bg-[#F8FCFD]' : 'bg-slate-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-center">
                        {val ? (
                          <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[#E6F3F6] text-[#006B81] border border-[#006B81]/30 tabular-nums">
                            {formatDateToDisplay(val)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                  );
                };

                return (
                  <tr key={t.ticketNo} className="hover:bg-slate-50 transition-colors group">
                    <td className="py-2.5 px-3 text-slate-500 font-medium border-r border-slate-200 sticky left-0 z-10 bg-white group-hover:bg-slate-50 tabular-nums">
                      {t.slNo || idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap sticky left-[50px] z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                      <button
                        onClick={() => setSelectedTicket(t)}
                        className="text-[#006B81] hover:underline font-bold cursor-pointer"
                      >
                        {t.ticketNo}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                      {t.department}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 border-r border-slate-200 whitespace-nowrap tabular-nums">
                      {t.raisedDateFormatted}
                    </td>
                    <td
                      className="py-2.5 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap max-w-[180px] truncate"
                      title={t.supportResource}
                    >
                      {t.supportResource}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-slate-200 whitespace-nowrap">
                      {t.supActionTakenTime || '—'}
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-200 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 border-r border-slate-200 max-w-xs truncate" title={t.details}>
                      {t.details || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                      {t.client}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium border-r border-slate-200 whitespace-nowrap">
                      {t.module}
                    </td>

                    {/* Dev Targets */}
                    {renderDateCell('dev1TargetDate', true)}
                    {renderDateCell('dev1RevisedDate', true)}
                    {renderDateCell('dev2TargetDate', true)}
                    {renderDateCell('dev2RevisedDate', true)}

                    {/* QA Targets */}
                    {renderDateCell('qa1TargetDate', false)}
                    {renderDateCell('qa1RevisedDate', false)}
                    {renderDateCell('qa2TargetDate', false)}
                    {renderDateCell('qa2RevisedDate', false)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
