import React from 'react';

/** Priority of a ticket. Plain text like the other cells: no box or colour inside a table cell. */
export const PriorityBadge: React.FC<{ priority: string }> = ({ priority }) => (
  <span className="text-xs font-medium text-slate-700 whitespace-nowrap">{priority || 'Medium'}</span>
);
