import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, Check, X } from 'lucide-react';
import { TableClearButton } from '../../components/TableToolbar';
import { FILTER_CONTROL, FilterBox, FilterDate, FilterRange } from '../../components/FilterControls';
import { MONTHS_META, MONTH_NAME_MAP } from '../utils/filterAggregator';

function formatYearLabel(y) {
  return y.length === 2 ? `20${y}` : y;
}

function formatYearSummary(years, availableYears) {
  if (!years || years.length === 0) return 'Select years...';
  if (availableYears.length > 0 && years.length === availableYears.length) return 'All Years';
  return years.map(formatYearLabel).join(', ');
}

function formatMonthSummary(months, hasYears) {
  if (!hasYears) return 'Select year first...';
  if (!months || months.length === 0) return 'Select months...';
  if (months.length === MONTHS_META.length) return 'All 12 Months';
  if (months.length <= 3) {
    return months.map((c) => MONTH_NAME_MAP[c]?.slice(0, 3) || c).join(', ');
  }
  return `${months.length} months selected`;
}

export default function FilterBar({
  availableYears,
  years = [],
  months = [],
  fromDate = '',
  toDate = '',
  onApply,
  onReset,
  recordCount,
  hideDateRange = false,
  yearLabel = 'Year(s)',
  monthLabel = 'Month(s)',
}) {
  const [draftYears, setDraftYears] = useState(years);
  const [draftMonths, setDraftMonths] = useState(months);
  const [draftFromDate, setDraftFromDate] = useState(fromDate);
  const [draftToDate, setDraftToDate] = useState(toDate);

  const [yearOpen, setYearOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const yearRef = useRef(null);
  const monthRef = useRef(null);

  // Sync draft when applied filters change (e.g., tab switch or reset)
  useEffect(() => {
    setDraftYears(years);
    setDraftMonths(months);
    setDraftFromDate(fromDate);
    setDraftToDate(toDate);
  }, [years, months, fromDate, toDate]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (yearRef.current && !yearRef.current.contains(e.target)) {
        setYearOpen(false);
      }
      if (monthRef.current && !monthRef.current.contains(e.target)) {
        setMonthOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasDraftYears = draftYears.length > 0;
  const allDraftYearsSelected =
    availableYears.length > 0 && draftYears.length === availableYears.length;
  const allDraftMonthsSelected = draftMonths.length === MONTHS_META.length;
  const hasDraft = Boolean(
    hasDraftYears || draftMonths.length > 0 || draftFromDate || draftToDate
  );

  const hasApplied = Boolean(
    years.length > 0 || months.length > 0 || fromDate || toDate
  );

  const isDirty =
    JSON.stringify(draftYears) !== JSON.stringify(years) ||
    JSON.stringify(draftMonths) !== JSON.stringify(months) ||
    draftFromDate !== fromDate ||
    draftToDate !== toDate;

  const toggleDraftYear = (y) => {
    const next = draftYears.includes(y)
      ? draftYears.filter((item) => item !== y)
      : [...draftYears, y].sort((a, b) => b.localeCompare(a));
    setDraftYears(next);
    if (next.length === 0) {
      setMonthOpen(false);
      setDraftMonths([]);
    }
  };

  const toggleAllDraftYears = () => {
    if (allDraftYearsSelected) {
      setDraftYears([]);
      setMonthOpen(false);
      setDraftMonths([]);
    } else {
      setDraftYears([...availableYears]);
    }
  };

  const toggleDraftMonth = (code) => {
    if (draftMonths.includes(code)) {
      setDraftMonths(draftMonths.filter((m) => m !== code));
    } else {
      setDraftMonths([...draftMonths, code].sort());
    }
  };

  const handleApply = () => {
    setYearOpen(false);
    setMonthOpen(false);
    onApply({
      years: draftYears,
      months: draftMonths,
      fromDate: draftFromDate,
      toDate: draftToDate,
    });
  };

  const handleReset = () => {
    setYearOpen(false);
    setMonthOpen(false);
    setDraftYears([]);
    setDraftMonths([]);
    setDraftFromDate('');
    setDraftToDate('');
    onReset();
  };

  const draftYearText = formatYearSummary(draftYears, availableYears);
  const draftMonthText = formatMonthSummary(draftMonths, hasDraftYears);
  const appliedYearText = formatYearSummary(years, availableYears);
  const appliedMonthText = formatMonthSummary(months, years.length > 0);

  return (
    <section className="space-y-2">
      <FilterBox
        right={
          <>
            {hasApplied && (
              <span className="text-slate-500 font-medium tabular-nums">{recordCount.toLocaleString()} tickets</span>
            )}
            {hasDraft && isDirty && !yearOpen && !monthOpen && (
              <button
                type="button"
                onClick={handleApply}
                className="inline-flex items-center gap-1 h-7 px-3 rounded-lg bg-[#006B81] text-white text-xs font-semibold hover:bg-[#005567] transition-colors cursor-pointer"
              >
                <Check className="w-3 h-3" /> Apply
              </button>
            )}
            {(hasDraft || hasApplied) && <TableClearButton title="Reset all filters" onClick={handleReset} />}
          </>
        }
      >
        {/* Multi-Select Years Popover */}
        <div className="relative flex items-center gap-2 font-semibold text-slate-700" ref={yearRef}>
          <CalendarDays className="w-4 h-4 text-[#006B81]" />
          <span className="whitespace-nowrap">{yearLabel} <span className="text-rose-500">*</span></span>
          <button
            type="button"
            onClick={() => setYearOpen((prev) => !prev)}
            className={`${FILTER_CONTROL} min-w-[130px] flex items-center justify-between gap-2`}
          >
            <span className="truncate">{draftYearText}</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                yearOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {yearOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30 space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-700">Select Years</span>
                <button
                  type="button"
                  onClick={toggleAllDraftYears}
                  className="text-xs font-semibold text-[#006B81] hover:underline cursor-pointer"
                >
                  {allDraftYearsSelected ? 'Clear All' : 'Select All'}
                </button>
              </div>
              <div className="space-y-1">
                {availableYears.map((y) => {
                  const active = draftYears.includes(y);
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => toggleDraftYear(y)}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#006B81] text-white border-[#006B81]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#E6F3F6] hover:border-[#006B81]/40'
                      }`}
                    >
                      <span>{formatYearLabel(y)}</span>
                      {active && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Multi-Select Months Popover */}
        <div
          className="relative flex items-center gap-2 font-semibold text-slate-700"
          ref={monthRef}
        >
          <span className="whitespace-nowrap">{monthLabel}</span>
          <button
            type="button"
            disabled={!hasDraftYears}
            onClick={() => setMonthOpen((prev) => !prev)}
            className={`${FILTER_CONTROL} min-w-[130px] flex items-center justify-between gap-2`}
          >
            <span className="truncate">{draftMonthText}</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                monthOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {monthOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30 space-y-2.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-700">Select Months</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftMonths(
                        allDraftMonthsSelected ? [] : MONTHS_META.map((m) => m.code)
                      )
                    }
                    className="text-xs font-semibold text-[#006B81] hover:underline cursor-pointer"
                  >
                    {allDraftMonthsSelected ? 'Clear All' : 'Select All'}
                  </button>
                  {draftMonths.length > 0 && !allDraftMonthsSelected && (
                    <button
                      type="button"
                      onClick={() => setDraftMonths([])}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {MONTHS_META.map((m) => {
                  const active = draftMonths.includes(m.code);
                  return (
                    <button
                      key={m.code}
                      type="button"
                      onClick={() => toggleDraftMonth(m.code)}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#006B81] text-white border-[#006B81]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-[#E6F3F6] hover:border-[#006B81]/40'
                      }`}
                    >
                      <span>{m.short}</span>
                      {active && <Check className="w-3 h-3" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {!hideDateRange && (
          <FilterRange>
            <FilterDate label="From" value={draftFromDate} onChange={setDraftFromDate} />
            <FilterDate label="To" value={draftToDate} onChange={setDraftToDate} />
          </FilterRange>
        )}
      </FilterBox>

      {/* Removable Active Applied Filter Chips */}
      {hasApplied && (
        <div className="flex flex-wrap items-center gap-1.5 px-1 text-xs">
          <span className="text-xs font-semibold text-slate-500 mr-1">
            Applied:
          </span>
          {years.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F3F6] text-[#006B81] font-medium border border-[#006B81]/30">
              Years: {appliedYearText}
              <button
                type="button"
                onClick={() => onApply({ years: [], months: [], fromDate, toDate })}
                className="hover:text-slate-900 cursor-pointer"
                aria-label="Remove year filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {months.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F3F6] text-[#006B81] font-medium border border-[#006B81]/30">
              Months: {appliedMonthText}
              <button
                type="button"
                onClick={() => onApply({ years, months: [], fromDate, toDate })}
                className="hover:text-slate-900 cursor-pointer"
                aria-label="Remove month filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {(fromDate || toDate) && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F3F6] text-[#006B81] font-medium border border-[#006B81]/30">
              Date: {fromDate || '...'} → {toDate || '...'}
              <button
                type="button"
                onClick={() => onApply({ years, months, fromDate: '', toDate: '' })}
                className="hover:text-slate-900 cursor-pointer"
                aria-label="Remove date filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </section>
  );
}
