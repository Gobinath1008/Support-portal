import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: number | string;
  icon: LucideIcon;
  onClick?: () => void;
  rightContent?: React.ReactNode;
  topContent?: React.ReactNode;
  className?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  icon: Icon,
  onClick,
  rightContent,
  topContent,
  className = '',
}) => {
  return (
    <div
      onClick={onClick}
      className={`group bg-white rounded-xl border border-slate-200 p-4 transition-all duration-150 flex flex-col justify-between ${className} ${
        onClick
          ? 'cursor-pointer hover:border-[#006B81] hover:shadow-xs'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600 truncate">{title}</span>
        <div className="w-7 h-7 rounded-lg bg-[#E6F3F6] text-[#006B81] flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </div>
      </div>

      {topContent && <div className="mt-1.5">{topContent}</div>}

      <div className="mt-3 flex items-end justify-between gap-2 flex-wrap">
        <div className="text-2xl font-bold text-slate-900 tracking-tight leading-none tabular-nums">
          {typeof value === 'number' ? value.toLocaleString() : value}
        </div>
        {rightContent}
      </div>
    </div>
  );
};
