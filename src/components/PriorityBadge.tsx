import React from 'react';

interface PriorityBadgeProps {
  priority: string;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority }) => {
  const p = (priority || '').toLowerCase().trim();

  let bg = 'bg-slate-100 text-slate-700 border-slate-200';

  if (p.includes('stopage') || p.includes('stoppage')) {
    bg = 'bg-slate-900 text-white border-slate-900 font-bold';
  } else if (p.includes('critical') || p.includes('urgent') || p.includes('p1')) {
    bg = 'bg-[#006B81] text-white border-[#006B81] font-semibold';
  } else if (p.includes('high') || p.includes('p2')) {
    bg = 'bg-[#E6F3F6] text-[#006B81] border-[#006B81]/30 font-semibold';
  } else if (p.includes('medium') || p.includes('p3')) {
    bg = 'bg-slate-100 text-slate-800 border-slate-300';
  } else if (p.includes('low') || p.includes('p4')) {
    bg = 'bg-white text-slate-600 border-slate-200';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${bg}`}
    >
      {priority || 'Medium'}
    </span>
  );
};
