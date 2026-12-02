// Pure renewal decisions and claim predicates. No prisma imports, so tests run under node --test.

import { classifyReminderWindow, computeExpiry } from "./subscription-core.ts";

export const RENEWAL_MATCH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface SubRow {
  id: string;
  status: string;
  orderId: string;
  productId: string;
  variantId: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  expiresAt: Date;
  reminderPreSentAt: Date | null;
  reminderDueSentAt: Date | null;
  renewedOrderId: string | null;
}

export type ReminderKind = "pre" | "due" | "skip";

/** Which reminder (if any) a subscription is eligible for right now. */
export function reminderKind(sub: SubRow, now: Date, leadDays: number, optedOut: boolean): ReminderKind {
  if (sub.status !== "active") return "skip";
  if (optedOut) return "skip";
  const window = classifyReminderWindow(sub.expiresAt, now, leadDays);
  if (window === "pre" && !sub.reminderPreSentAt) return "pre";
  if (window === "due" && !sub.reminderDueSentAt) return "due";
  return "skip";
}

/** Atomic claim predicates. Each succeeds for at most one caller. */
export const preClaimWhere = (id: string) => ({ id, status: "active", reminderPreSentAt: null });
export const dueClaimWhere = (id: string) => ({ id, status: "active", reminderDueSentAt: null });

/**
 * True when a new paid order should mark this subscription as renewed:
 * same customer (email or phone), same product and variant, still active or lapsed within 7 days,
 * and not the subscription's own original order.
 */
export function isRenewalMatch(
  sub: SubRow,
  order: { id: string; customerEmail: string | null; customerPhone: string | null; productId: string; variantId: string | null },
  now: Date
): boolean {
  if (sub.status !== "active" && sub.status !== "expired") return false;
  if (sub.status === "expired" && sub.expiresAt.getTime() < now.getTime() - RENEWAL_MATCH_WINDOW_MS) return false;
  if (sub.orderId === order.id) return false;
  if (sub.productId !== order.productId) return false;
  if ((sub.variantId ?? null) !== (order.variantId ?? null)) return false;
  const sameEmail = !!order.customerEmail && sub.customerEmail === order.customerEmail;
  const samePhone = !!order.customerPhone && sub.customerPhone === order.customerPhone;
  return sameEmail || samePhone;
}

/** Expiry in whole days from a start date. Null means non-expiring. */
export function expiryFromStart(startsAt: Date, durationDays: number | null | undefined): Date | null {
  return computeExpiry(startsAt, durationDays);
}

export function webhookEventFor(kind: "pre" | "due" | "expired"): "subscription.expiring_soon" | "subscription.expired" {
  return kind === "expired" ? "subscription.expired" : "subscription.expiring_soon";
}
