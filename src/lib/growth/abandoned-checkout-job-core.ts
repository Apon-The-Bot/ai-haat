// Pure eligibility decisions for the recovery job. No prisma imports.

export interface DraftRow {
  status: string;
  convertedOrderId: string | null;
  remindedAt: Date | null;
  reminderCount: number;
  customerEmail: string | null;
  customerPhone: string | null;
  expiresAt: Date;
  updatedAt: Date;
}

export type Decision =
  | { action: "skip"; reason: string }
  | { action: "opt_out" }
  | { action: "auto_recover" }
  | { action: "candidate" };

/**
 * Decides what the job does with one draft. Order of checks matters:
 * linked-order and state guards first, then opt-out, then recent-order suppression.
 */
export function decideEligibility(
  row: DraftRow,
  now: Date,
  delayMins: number,
  checks: { optedOut?: boolean; hasRecentOrder?: boolean } = {}
): Decision {
  if (row.status !== "active") return { action: "skip", reason: "not_active" };
  if (row.convertedOrderId) return { action: "skip", reason: "linked_to_order" };
  if (row.remindedAt || row.reminderCount !== 0) return { action: "skip", reason: "already_reminded" };
  if (row.expiresAt.getTime() <= now.getTime()) return { action: "skip", reason: "expired" };
  if (!row.customerEmail && !row.customerPhone) return { action: "skip", reason: "no_contact" };
  if (row.updatedAt.getTime() > now.getTime() - delayMins * 60_000) return { action: "skip", reason: "too_recent" };
  if (checks.optedOut) return { action: "opt_out" };
  if (checks.hasRecentOrder) return { action: "auto_recover" };
  return { action: "candidate" };
}

/** Atomic claim predicate. updateMany with this where clause succeeds for exactly one caller. */
export function claimWhere(id: string) {
  return { id, status: "active", convertedOrderId: null, remindedAt: null, reminderCount: 0 };
}

/** Parses ABANDONED_CHECKOUT_DELAY_MINS with a safe default and bounds. */
export function parseDelayMins(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 && n <= 1440 ? Math.floor(n) : 20;
}
