// Pure abandoned-checkout logic. No prisma or framework imports, so it runs in node --test.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const RECOVERY_WINDOW_MS = 48 * 60 * 60 * 1000;
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface CartSnapshotItem {
  productId: string;
  variantId: string | null;
  title: string;
  quantity: number;
  unitPriceBdt: number;
}

/** Normalises a Bangladesh mobile number to 8801XXXXXXXXX. Returns null when invalid. */
export function normalizeBdPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const digits = raw.replace(/[\s\-()]/g, "").replace(/^\+/, "");
  if (/^01[3-9]\d{8}$/.test(digits)) return `880${digits.slice(1)}`;
  if (/^8801[3-9]\d{8}$/.test(digits)) return digits;
  return null;
}

/** Trims, lowercases and validates basic email syntax. Returns null when invalid. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 191) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}

/** Strips tags and control characters and caps length. */
export function cleanText(value: unknown, maxLen: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/<[^>]*>?/g, "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  return clean ? clean.slice(0, maxLen) : null;
}

/** 32 random bytes, URL-safe base64 (43 chars). */
export function generateRecoveryToken(): string {
  return randomBytes(32).toString("base64url");
}

// ─── HMAC unsubscribe tokens ───────────────────────────────────

function signingKey(): string | null {
  const secret = process.env.NEXTAUTH_SECRET;
  return secret && secret.length >= 16 ? secret : null;
}

function sign(payloadB64: string, key: string): string {
  return createHmac("sha256", key).update(payloadB64).digest("base64url");
}

/** Signs an opt-out token. Returns null when no server secret is configured. */
export function createUnsubscribeToken(
  input: { email?: string | null; phone?: string | null; source?: string | null },
  key: string | null = signingKey()
): string | null {
  if (!key) return null;
  const email = normalizeEmail(input.email ?? "");
  const phone = normalizeBdPhone(input.phone ?? "");
  if (!email && !phone) return null;
  const payload = Buffer.from(JSON.stringify({ e: email, p: phone, s: cleanText(input.source, 64) ?? "marketing" })).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

/** Verifies a token with a timing-safe comparison. Returns null for anything tampered or malformed. */
export function verifyUnsubscribeToken(
  token: unknown,
  key: string | null = signingKey()
): { email: string | null; phone: string | null; source: string } | null {
  if (!key || typeof token !== "string" || token.length > 1024) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(payload, key));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    const email = typeof data.e === "string" ? normalizeEmail(data.e) : null;
    const phone = typeof data.p === "string" ? normalizeBdPhone(data.p) : null;
    if (!email && !phone) return null;
    return { email, phone, source: typeof data.s === "string" ? data.s : "marketing" };
  } catch {
    return null;
  }
}

// ─── Live re-validation of a cart snapshot ─────────────────────

export interface LiveProductState {
  available: boolean;
  unitPriceBdt: number;
}

/** Keys live state by `${productId}:${variantId ?? "default"}`. */
export function liveKey(productId: string, variantId: string | null | undefined): string {
  return `${productId}:${variantId || "default"}`;
}

/**
 * Replaces snapshot prices with live prices and drops anything unpublished, out of stock, or missing.
 * Never trusts the stored unitPriceBdt.
 */
export function revalidateCartSnapshot(
  snapshot: CartSnapshotItem[],
  live: Map<string, LiveProductState>
): { items: Array<CartSnapshotItem & { unitPriceBdt: number }>; skipped: CartSnapshotItem[] } {
  const items: Array<CartSnapshotItem & { unitPriceBdt: number }> = [];
  const skipped: CartSnapshotItem[] = [];
  for (const item of snapshot) {
    const state = live.get(liveKey(item.productId, item.variantId));
    const quantity = Math.min(Math.max(Math.trunc(item.quantity) || 1, 1), 20);
    if (!state || !state.available || !(state.unitPriceBdt > 0)) {
      skipped.push(item);
      continue;
    }
    items.push({ ...item, quantity, unitPriceBdt: Math.round(state.unitPriceBdt * 100) / 100 });
  }
  return { items, skipped };
}

// ─── Auto-suppression matching ─────────────────────────────────

export interface RecoveryIdentifiers {
  recoveryToken?: string | null;
  sessionKey?: string | null;
  email?: string | null;
  phone?: string | null;
}

/** True when a checkout belongs to the same customer or visit and is still recoverable within 48h. */
export function matchesForSuppression(
  checkout: {
    recoveryToken: string;
    sessionKey: string | null;
    customerEmail: string | null;
    customerPhone: string | null;
    status: string;
    updatedAt: Date;
  },
  ids: RecoveryIdentifiers,
  now: Date = new Date()
): boolean {
  if (checkout.status !== "active" && checkout.status !== "reminded") return false;
  if (now.getTime() - checkout.updatedAt.getTime() > RECOVERY_WINDOW_MS) return false;
  const email = normalizeEmail(ids.email ?? "");
  const phone = normalizeBdPhone(ids.phone ?? "");
  return (
    (!!ids.recoveryToken && checkout.recoveryToken === ids.recoveryToken) ||
    (!!ids.sessionKey && checkout.sessionKey === ids.sessionKey) ||
    (!!email && checkout.customerEmail === email) ||
    (!!phone && checkout.customerPhone === phone)
  );
}

export const RECOVERY_CART_COOKIE = "aihaat_recovery_cart";
export const CHECKOUT_DRAFT_COOKIE = "aihaat_checkout_draft";

export interface RecoveryCartLine {
  productId: string;
  variantId: string | null;
  quantity: number;
}

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Parses the httpOnly recovery cookie written by /checkout/recover/[token].
 * Anything malformed yields an empty list. Ids are whitelisted and quantities clamped.
 */
export function parseRecoveryCartCookie(raw: string | null | undefined): RecoveryCartLine[] {
  if (!raw || raw.length > 8000) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: RecoveryCartLine[] = [];
  for (const entry of data.slice(0, 30)) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.productId !== "string" || !ID_RE.test(e.productId)) continue;
    const variantId = typeof e.variantId === "string" && ID_RE.test(e.variantId) ? e.variantId : null;
    const qty = Math.trunc(Number(e.quantity));
    out.push({ productId: e.productId, variantId, quantity: Number.isFinite(qty) ? Math.min(Math.max(qty, 1), 20) : 1 });
  }
  return out;
}

/** Client-side check used before a draft is sent. Mirrors the server rules. */
export function isLikelyValidEmail(value: string): boolean {
  return normalizeEmail(value) !== null;
}
