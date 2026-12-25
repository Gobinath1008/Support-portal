import React from 'react';

/** Status of a ticket. Plain text like the other cells: no box or colour inside a table cell. */
export const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className="text-xs font-medium text-slate-700 whitespace-nowrap">{status || 'Unknown'}</span>
);
