// Server-only: hashing for Meta CAPI user data.
// Kept out of ./sanitize so client components that import the sanitizers do not
// pull Node's crypto module (and its ~100 KB browser polyfill) into the bundle.

import { createHash } from "crypto";

/**
 * SHA-256 hash for Meta CAPI user data fields.
 * Normalizes: lowercase, trim, then SHA-256 hex.
 */
export function hashForCapi(value: string): string {
  if (!value || typeof value !== "string") return "";
  const normalized = value.toLowerCase().trim();
  return createHash("sha256").update(normalized).digest("hex");
}
