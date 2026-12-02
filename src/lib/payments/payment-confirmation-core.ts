// Pure payment idempotency helpers. No prisma or framework imports, so they run in node --test.

import { createHash, timingSafeEqual } from "node:crypto";

export const DELIVERY_LOCK_TTL_MS = 10 * 60 * 1000;

const SECRET_KEY_PATTERN = /(secret|token|password|passwd|signature|authorization|api[_-]?key|apikey|credential|private|cookie|session|hash_key)/i;
const MAX_STRING = 2000;

/** Deep copy with secret-looking keys replaced. Never mutates the input. */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[truncated]";
  if (value === null || value === undefined) return value ?? null;
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 100).map((v) => redactSecrets(v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SECRET_KEY_PATTERN.test(k) ? "[REDACTED]" : redactSecrets(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

/** SHA-256 of the raw body, used to detect replays with altered content. */
export function payloadHash(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/** Constant-time comparison of two hex or base64 strings. False on any length mismatch. */
export function signatureMatches(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Decides what to do with an inbound webhook given any existing event row. */
export function decideWebhookAction(existing: { status: string } | null): "process" | "duplicate" {
  if (!existing) return "process";
  if (existing.status === "processed") return "duplicate";
  // received or failed rows may be retried: the paid transition itself is still atomic.
  return "process";
}

export function isLockStale(attemptedAt: Date | null, now: Date, ttlMs = DELIVERY_LOCK_TTL_MS): boolean {
  if (!attemptedAt) return true;
  return now.getTime() - attemptedAt.getTime() > ttlMs;
}

export const webhookAlertKey = (provider: string) => `webhook_sig_${provider}`;
export const deliveryAlertKey = (orderId: string) => `delivery_fail_${orderId}`;
export const dbDownAlertKey = "db_down";
