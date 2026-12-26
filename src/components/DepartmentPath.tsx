import React from 'react';
import { ChevronRight } from 'lucide-react';

/** "Development 8h 00m > Support 13h 25m" or "Dev Pending 4 Days 3h > QA Pending 5h 10m" -> [name, time] of each step, in order. Null for other text ("Marked together"). */
const readSteps = (path: string): [string, string][] | null => {
  const steps: [string, string][] = [];
  for (const step of path.split(' > ')) {
    const m = step.trim().match(/^(.+) (\d+h \d{2}m|\d+ Days? \d+h)$/);
    if (!m) return null;
    steps.push([m[1], m[2]]);
  }
  return steps;
};

/** Who had the ticket and for how long, in the order it moved. */
export const DepartmentPath: React.FC<{ path: string }> = ({ path }) => {
  const steps = path ? readSteps(path) : null;
  if (!steps) return <span className="text-slate-500">{path || '—'}</span>;
  return (
    <ol className="flex items-center gap-3">
      {steps.map(([name, time], i) => (
        <li key={i} className="flex items-center gap-3 leading-4">
          {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />}
          <div>
            <div className="text-[11px] font-normal text-slate-500">{name}</div>
            <div className="font-bold text-slate-900">{time}</div>
          </div>
        </li>
      ))}
    </ol>
  );
};
