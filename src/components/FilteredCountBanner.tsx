import React from 'react';
import { Filter, X } from 'lucide-react';

interface FilterChip {
  label: string;
  value: string;
  onRemove?: () => void;
}

interface FilteredCountBannerProps {
  /** Number of records after all filters applied */
  filteredCount: number;
  /** Total records before any filtering */
  totalCount: number;
  /** Human-readable noun, e.g. "tickets", "records" */
  noun?: string;
  /** Active filter chips to display */
  chips?: FilterChip[];
  /** Callback to clear all filters at once */
  onClearAll?: () => void;
}

/**
 * A slim, always-visible pill banner that shows how many records survived
 * the active filters. When no filters are applied it renders a neutral grey
 * "showing all" state. When filters reduce the total it turns blue and lists
 * the active criteria as removable chips.
 */
export const FilteredCountBanner: React.FC<FilteredCountBannerProps> = ({
  filteredCount,
  totalCount,
  noun = 'tickets',
  chips = [],
  onClearAll,
}) => {
  const isFiltered = filteredCount !== totalCount || chips.length > 0;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium transition-all ${
        isFiltered
          ? 'bg-[#E6F3F6] border-[#006B81]/30 text-slate-900'
          : 'bg-white border-slate-200 text-slate-500'
      }`}
    >
      {/* Icon + count text */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Filter className={`w-3.5 h-3.5 ${isFiltered ? 'text-[#006B81]' : 'text-slate-400'}`} />
        {isFiltered ? (
          <span>
            Showing{' '}
            <strong className="text-[#006B81]">
              {filteredCount.toLocaleString()}
            </strong>{' '}
            of{' '}
            <strong className="text-slate-900">{totalCount.toLocaleString()}</strong>{' '}
            {noun}
          </span>
        ) : (
          <span>
            Showing all{' '}
            <strong className="text-slate-900">{totalCount.toLocaleString()}</strong>{' '}
            {noun}
          </span>
        )}
      </div>

      {/* Active filter chips */}
      {chips.length > 0 && (
        <>
          <span className="text-slate-300 select-none">|</span>
          {chips.map((chip, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#006B81]/30 text-[#006B81] font-semibold"
            >
              <span className="text-slate-500 font-normal">{chip.label}:</span>
              {chip.value}
              {chip.onRemove && (
                <button
                  onClick={chip.onRemove}
                  className="ml-0.5 hover:text-slate-900 transition-colors cursor-pointer"
                  title={`Remove ${chip.label} filter`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}

          {/* Clear all */}
          {onClearAll && (
            <button
              onClick={onClearAll}
              className="ml-auto shrink-0 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-900 text-white hover:bg-slate-800 transition-colors font-semibold cursor-pointer"
            >
              <X className="w-3 h-3" />
              Clear all
            </button>
          )}
        </>
      )}
    </div>
  );
};
