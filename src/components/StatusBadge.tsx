import React from 'react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const s = (status || '').toLowerCase().trim();

  let bg = 'bg-slate-50 text-slate-700 border-slate-200';
  let dot = 'bg-slate-400';

  if (s.includes('open')) {
    bg = 'bg-[#E6F3F6] text-[#006B81] border-[#006B81]/30';
    dot = 'bg-[#006B81]';
  } else if (s.includes('in progress') || s.includes('wip')) {
    bg = 'bg-slate-100 text-slate-800 border-slate-300';
    dot = 'bg-slate-700';
  } else if (s.includes('development') || s.includes('dev')) {
    bg = 'bg-[#E6F3F6] text-[#006B81] border-[#006B81]/30';
    dot = 'bg-[#006B81]';
  } else if (s.includes('qa') || s.includes('test') || s.includes('quality')) {
    bg = 'bg-slate-900 text-white border-slate-900';
    dot = 'bg-white';
  } else if (s.includes('resolved') || s.includes('closed') || s.includes('completed')) {
    bg = 'bg-white text-slate-700 border-slate-300';
    dot = 'bg-slate-500';
  } else if (s.includes('pending') || s.includes('hold')) {
    bg = 'bg-slate-100 text-slate-900 border-slate-300';
    dot = 'bg-slate-900';
  } else if (s.includes('product')) {
    bg = 'bg-[#E6F3F6] text-[#006B81] border-[#006B81]/30';
    dot = 'bg-[#006B81]';
  } else if (s.includes('reopened')) {
    bg = 'bg-slate-900 text-white border-slate-900';
    dot = 'bg-[#38BDF8]';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap shadow-2xs ${bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dot}`} />
      <span>{status || 'Unknown'}</span>
    </span>
  );
};
