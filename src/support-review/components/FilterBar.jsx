import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, Check, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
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
    <section className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        {/* Multi-Select Years Popover */}
        <div className="lg:col-span-2 relative" ref={yearRef}>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            {yearLabel} <span className="text-rose-500">*</span>
          </label>
          <button
            type="button"
            onClick={() => setYearOpen((prev) => !prev)}
            className={`w-full h-9 rounded-lg border px-3 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              hasDraftYears
                ? 'border-blue-300 bg-blue-50/40 text-blue-800'
                : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
            }`}
          >
            <span className="truncate">{draftYearText}</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                yearOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {yearOpen && (
            <div className="absolute left-0 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30 space-y-2">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-700">Select Years</span>
                <button
                  type="button"
                  onClick={toggleAllDraftYears}
                  className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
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
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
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
          className={`${hideDateRange ? 'lg:col-span-4' : 'lg:col-span-3'} relative`}
          ref={monthRef}
        >
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            {monthLabel}
          </label>
          <button
            type="button"
            disabled={!hasDraftYears}
            onClick={() => setMonthOpen((prev) => !prev)}
            className={`w-full h-9 rounded-lg border px-3 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors ${
              !hasDraftYears
                ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                : draftMonths.length > 0
                ? 'border-blue-300 bg-blue-50/40 text-blue-800 cursor-pointer'
                : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 cursor-pointer'
            }`}
          >
            <span className="flex items-center gap-2 truncate">
              <Calendar className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{draftMonthText}</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 text-slate-400 transition-transform ${
                monthOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {monthOpen && (
            <div className="absolute left-0 mt-1.5 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30 space-y-2.5">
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
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    {allDraftMonthsSelected ? 'Clear All' : 'Select All'}
                  </button>
                  {draftMonths.length > 0 && !allDraftMonthsSelected && (
                    <button
                      type="button"
                      onClick={() => setDraftMonths([])}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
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
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-blue-50 hover:border-blue-200'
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
          <>
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={draftFromDate}
                onChange={(e) => setDraftFromDate(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={draftToDate}
                onChange={(e) => setDraftToDate(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </>
        )}

        {/* Apply, Status & Reset */}
        <div
          className={`${
            hideDateRange ? 'lg:col-span-6' : 'lg:col-span-3'
          } flex items-center justify-end gap-2 h-9`}
        >
          {hasApplied && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums">
              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
              {recordCount.toLocaleString()}
            </span>
          )}
          {hasDraft && isDirty && !yearOpen && !monthOpen && (
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer shadow-xs transition-all"
            >
              <Check className="w-3.5 h-3.5" />
              Apply
            </button>
          )}
          <button
            type="button"
            disabled={!hasDraft && !hasApplied}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Removable Active Applied Filter Chips */}
      {hasApplied && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100 text-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
            Applied:
          </span>
          {years.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium border border-blue-100">
              Years: {appliedYearText}
              <button
                type="button"
                onClick={() => onApply({ years: [], months: [], fromDate, toDate })}
                className="hover:text-blue-900 cursor-pointer"
                aria-label="Remove year filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {months.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium border border-blue-100">
              Months: {appliedMonthText}
              <button
                type="button"
                onClick={() => onApply({ years, months: [], fromDate, toDate })}
                className="hover:text-blue-900 cursor-pointer"
                aria-label="Remove month filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {(fromDate || toDate) && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium border border-blue-100">
              Date: {fromDate || '...'} → {toDate || '...'}
              <button
                type="button"
                onClick={() => onApply({ years, months, fromDate: '', toDate: '' })}
                className="hover:text-blue-900 cursor-pointer"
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
