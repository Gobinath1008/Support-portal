import React from 'react';

/** One look for every dropdown and date box used as a filter. */
export const FILTER_CONTROL =
  'h-8 px-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:border-[#006B81] cursor-pointer disabled:text-slate-400 disabled:cursor-not-allowed';

/** White bar that holds the filters of a page. right = count / Clear, kept at the right end. */
export const FilterBox: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div className="bg-white rounded-xl border border-slate-200 px-4 py-2.5 flex items-center gap-x-4 gap-y-2 flex-wrap text-xs">
    {children}
    {right && <div className="ml-auto flex items-center gap-3">{right}</div>}
  </div>
);

/** Filter name with its control beside it. icon marks the first / main filter of the bar. */
export const FilterField: React.FC<{ label: string; icon?: React.ReactNode; children: React.ReactNode }> = ({ label, icon, children }) => (
  <label className="flex items-center gap-2 font-semibold text-slate-700 min-w-0">
    {icon}
    <span className="whitespace-nowrap">{label}</span>
    {children}
  </label>
);

/** Dropdown filter. */
export const FilterSelect: React.FC<{
  label: string;
  icon?: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}> = ({ label, icon, value, onChange, children }) => (
  <FilterField label={label} icon={icon}>
    <select value={value} onChange={e => onChange(e.target.value)} className={`${FILTER_CONTROL} max-w-[190px] truncate`}>
      {children}
    </select>
  </FilterField>
);

/** Date filter. invalid = red border. */
export const FilterDate: React.FC<{
  label: string;
  icon?: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  invalid?: boolean;
}> = ({ label, icon, value, onChange, min, max, invalid }) => (
  <FilterField label={label} icon={icon}>
    <input
      type="date"
      value={value}
      min={min || undefined}
      max={max || undefined}
      onChange={e => onChange(e.target.value)}
      className={`${FILTER_CONTROL} ${invalid ? '!border-rose-500' : ''}`}
    />
  </FilterField>
);

/** Keeps From and To next to each other when the bar wraps. */
export const FilterRange: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex items-center gap-4 flex-wrap sm:flex-nowrap">{children}</div>
);

/** Message for a From date after the To date. */
export const FilterError: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span role="alert" className="font-semibold text-rose-700">{children}</span>
);
