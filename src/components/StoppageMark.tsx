import React from 'react';
import { AlertOctagon } from 'lucide-react';

/** Live Stoppage mark beside a ticket number: the Dashboard's Live Stoppage icon and red text, no box. */
export const StoppageMark: React.FC<{ label?: string }> = ({ label = 'Stoppage' }) => (
  <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 whitespace-nowrap" title="Live Stoppage ticket">
    <AlertOctagon className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
    {label}
  </span>
);
