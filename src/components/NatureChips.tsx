import React from 'react';

export type NaturePick = 'defect' | 'dataUpdate';

const CHIPS = [
  {
    key: 'defect' as const,
    label: 'Defect',
    title: 'Defect + Logical + Performance + Missed during Test Execution + Due to Impact of Solved Points',
    base: 'bg-rose-50 text-rose-700',
    hover: 'cursor-pointer hover:ring-1 hover:ring-rose-300',
    active: 'ring-1 ring-rose-400',
  },
  {
    key: 'dataUpdate' as const,
    label: 'Data Update',
    title: 'Data Update',
    base: 'bg-[#E6F3F6] text-[#006B81]',
    hover: 'cursor-pointer hover:ring-1 hover:ring-[#006B81]/40',
    active: 'ring-1 ring-[#006B81]',
  },
];

interface NatureChipsProps {
  defect: number;
  dataUpdate: number;
  /** Shown as a grey chip when above 0 */
  others?: number;
  /** Click on a chip: only those tickets. Without it the chips are plain counts. */
  onPick?: (nature: NaturePick) => void;
  /** The chosen chip */
  active?: string;
}

/** Defect and Data Update counts side by side. The one design for every card and box. */
export const NatureChips: React.FC<NatureChipsProps> = ({ defect, dataUpdate, others = 0, onPick, active }) => {
  const counts = { defect, dataUpdate };
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-[11px] leading-4 font-semibold tabular-nums whitespace-nowrap">
      {CHIPS.map(c => (
        <span
          key={c.key}
          title={onPick ? `Click to see only: ${c.title}` : c.title}
          {...(onPick && {
            role: 'button',
            tabIndex: 0,
            'aria-pressed': active === c.key,
            // the card or box around the chips has its own click
            onClick: (e: React.MouseEvent) => { e.stopPropagation(); onPick(c.key); },
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              e.stopPropagation();
              onPick(c.key);
            },
          })}
          className={`px-1.5 py-0.5 rounded ${c.base} ${onPick ? c.hover : ''} ${active === c.key ? c.active : ''}`}
        >
          {c.label}: {counts[c.key]}
        </span>
      ))}
      {others > 0 && (
        <span title="Other natures / no nature in sheet" className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
          Others: {others}
        </span>
      )}
    </span>
  );
};
