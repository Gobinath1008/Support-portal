// Title for the All Tickets screen, based on which Dashboard box/div opened it.
export function getAllTicketsTitle(filters: { assignedDepartment?: string }): string {
  if (filters.assignedDepartment && filters.assignedDepartment !== 'ALL') return filters.assignedDepartment;
  const t = (filters as { drilldownTitle?: string }).drilldownTitle;
  return t || 'All Tickets';
}
