import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NatureChips } from '../NatureChips';
import { AgingBucket } from '../../types/ticket';

type BucketLike = Pick<AgingBucket, 'label' | 'count' | 'sharePercent'> & {
  /** Optional nature counts: shown as Defect / Data Update chips on the card */
  defect?: number;
  dataUpdate?: number;
};
export type AgingNature = 'all' | 'defect' | 'dataUpdate';

interface SupportAgingBarChartProps<T extends BucketLike> {
  buckets: T[];
  onBucketClick?: (bucket: T) => void;
  /** Optional colours per bucket (defaults to the 4-tier dashboard palette) */
  colors?: string[];
  /** Label under the total in the donut */
  centerLabel?: string;
  /** Highlights the selected bucket card */
  activeLabel?: string | null;
  /** Tailwind grid classes for the cards */
  cardsGridClassName?: string;
  /** Click on the card's Defect / Data Update count (only when buckets carry defect / dataUpdate) */
  onNatureClick?: (bucket: T, nature: Exclude<AgingNature, 'all'>) => void;
  /** Highlights the chosen Defect / Data Update on the active card */
  activeNature?: AgingNature;
  /** Click on the total in the middle of the donut (e.g. show all tickets) */
  onCenterClick?: () => void;
  /** Highlights the donut total as selected */
  centerActive?: boolean;
}

export function SupportAgingBarChart<T extends BucketLike>({
  buckets,
  onBucketClick,
  colors,
  centerLabel = 'Pending',
  activeLabel = null,
  cardsGridClassName = 'grid grid-cols-2 gap-3',
  onNatureClick,
  activeNature = 'all',
  onCenterClick,
  centerActive = false,
}: SupportAgingBarChartProps<T>) {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const totalPending = buckets.reduce((acc, b) => acc + b.count, 0);

  // Strictly Black, Slate & Tactive Blue palette by tier index
  const getTierMeta = (idx: number) => {
    const palette = [
      { strokeColor: '#94A3B8', dotColor: '#94A3B8' },
      { strokeColor: '#38BDF8', dotColor: '#0284C7' },
      { strokeColor: '#006B81', dotColor: '#006B81' },
      { strokeColor: '#0F172A', dotColor: '#0F172A' },
    ];
    if (colors && colors.length > 0) {
      const c = colors[idx % colors.length];
      return { strokeColor: c, dotColor: c };
    }
    return palette[idx % palette.length];
  };

  const size = 148;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  return (
    <div className="w-full flex flex-col justify-center">
      <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-5 py-1">
        {/* Donut Chart */}
        <div className="flex flex-col items-center justify-center shrink-0">
          <div className="relative w-[148px] h-[148px] flex items-center justify-center">
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="rotate-[-90deg]"
            >
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
              />

              {buckets.map((b, idx) => {
                const meta = getTierMeta(idx);
                const pct = totalPending > 0 ? (b.count / totalPending) * 100 : 0;
                if (pct <= 0) return null;

                const strokeDasharray = `${(pct / 100) * circumference} ${circumference}`;
                const strokeDashoffset = -((accumulatedPercent / 100) * circumference);
                accumulatedPercent += pct;

                const isHovered = hoveredLabel === b.label;

                return (
                  <circle
                    key={b.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={meta.strokeColor}
                    strokeWidth={isHovered ? strokeWidth + 3 : strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="butt"
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredLabel(b.label)}
                    onMouseLeave={() => setHoveredLabel(null)}
                    onClick={() => onBucketClick && onBucketClick(b)}
                  />
                );
              })}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none select-none text-center">
              {onCenterClick ? (
                <button
                  type="button"
                  title={`Click to see all ${totalPending} tickets`}
                  onClick={onCenterClick}
                  className={`pointer-events-auto w-[96px] h-[96px] rounded-full flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    centerActive ? 'bg-[#E6F3F6] ring-2 ring-[#006B81]/30' : 'hover:bg-[#F0F9FB]'
                  }`}
                >
                  <span className={`text-2xl font-bold tracking-tight leading-none tabular-nums ${centerActive ? 'text-[#006B81]' : 'text-slate-900'}`}>
                    {totalPending}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 mt-1">
                    {centerLabel}
                  </span>
                </button>
              ) : (
                <>
                  <span className="text-2xl font-bold text-slate-900 tracking-tight leading-none tabular-nums">
                    {totalPending}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 mt-1">
                    {centerLabel}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 2x2 Cards: Clean White, Black & Tactive Blue */}
        <div className={cardsGridClassName}>
          {buckets.map((b, idx) => {
            const meta = getTierMeta(idx);
            const isHovered = hoveredLabel === b.label || activeLabel === b.label;

            return (
              <div
                key={b.label}
                onMouseEnter={() => setHoveredLabel(b.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                onClick={() => onBucketClick && onBucketClick(b)}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer group flex flex-col justify-between bg-white ${
                  activeLabel === b.label
                    ? 'border-[#006B81] bg-[#F0F9FB] ring-2 ring-[#006B81]/25'
                    : isHovered
                      ? 'border-[#006B81] bg-[#F8FCFD]'
                      : 'border-slate-200 hover:border-[#006B81]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.dotColor }}
                    />
                    <span className="text-xs font-medium text-slate-700">{b.label}</span>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#006B81] transition-colors" />
                </div>

                <div className="flex items-baseline justify-between mt-2.5 gap-2">
                  <span className="text-2xl font-bold text-slate-900 tracking-tight tabular-nums">
                    {b.count}
                  </span>
                  <span className="text-xs font-semibold px-1.5 py-0.5 rounded-md bg-[#E6F3F6] text-[#006B81] tabular-nums shrink-0">
                    {b.sharePercent}%
                  </span>
                </div>

                {(b.defect !== undefined || b.dataUpdate !== undefined) && (
                  <div className="mt-2 pt-2 border-t border-slate-100">
                    <NatureChips
                      defect={b.defect ?? 0}
                      dataUpdate={b.dataUpdate ?? 0}
                      onPick={n => onNatureClick?.(b, n)}
                      active={activeLabel === b.label ? activeNature : undefined}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
