/**
 * Utility to filter out unwanted statuses from Excel sheets.
 * Excluded statuses as requested:
 * - To be Verified
 * - Clarified
 * - Closed
 * - Scenario Awaited
 * - Hold
 * - Duplicate
 * - Cancelled / Canceled
 */

export const EXCLUDED_STATUS_PATTERNS = [
  'to be verified',
  'client - clarified',
  'closed',
  'resolved',
  'completed',
  'scenario awaited',
  'hold',
  'on hold',
  'duplicate',
  'cancelled',
  'canceled',
] as const;

export const OVERDUE_EXCLUDED_STATUS_PATTERNS = [
  'client - need clarification',
  'delivery - hold',
  'delivery - to be verified',
  'support - solved',
  'support - closed',
] as const;

export const ESCALATION_EXCLUDED_STATUS_PATTERNS = [
  'to be verified',
  'clarified',
  'closed',
  'scenario awaited',
  'hold',
  'on hold',
  'duplicate',
  'cancelled',
  'canceled',
] as const;

function matchesStatusPattern(status: string | null | undefined, patterns: readonly string[]): boolean {
  if (!status) return false;
  const s = String(status).toLowerCase().trim().replace(/\s+/g, ' ');
  if (!s) return false;

  const sNormalizedDash = s.replace(/\s*-\s*/g, ' - ');
  const sNoDash = s.replace(/\s*-\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const leaf = s.includes(' - ') ? s.split(' - ').pop()!.trim() : s;

  return patterns.some(excluded => {
    const exNoDash = excluded.replace(/\s*-\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (s === excluded || sNormalizedDash === excluded || sNoDash === exNoDash || leaf === excluded) {
      return true;
    }
    if (excluded === 'closed' && (leaf === 'closed' || leaf.startsWith('closed '))) return true;
    if (excluded === 'cancelled' && (leaf === 'cancelled' || leaf === 'canceled')) return true;
    if (excluded === 'to be verified' && (leaf === 'to be verified' || leaf === 'tobe verified' || leaf === 'to-be-verified')) return true;
    return false;
  });
}

/**
 * Checks whether a given status should be excluded/ignored from all uploaded Excel sheets.
 */
export function isExcludedStatus(status?: string | null): boolean {
  return matchesStatusPattern(status, EXCLUDED_STATUS_PATTERNS);
}

/**
 * Checks whether a ticket's status should be excluded specifically from Overdue Tickets.
 */
export function isOverdueExcludedStatus(status?: string | null): boolean {
  return matchesStatusPattern(status, OVERDUE_EXCLUDED_STATUS_PATTERNS);
}

/**
 * Checks whether a ticket's status should be excluded from Escalation Dashboard
 * (To be Verified, Clarified, Closed, Scenario Awaited, Hold, Duplicate, Cancelled).
 */
export function isEscalationExcludedStatus(status?: string | null): boolean {
  return matchesStatusPattern(status, ESCALATION_EXCLUDED_STATUS_PATTERNS);
}
