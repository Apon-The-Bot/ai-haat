// Cache policy for the service worker. public/sw.js mirrors these exact lists; scripts/pwa-media.test.mjs
// reads sw.js and asserts the two stay identical.

export const CACHE_NAME = "aihaat-static-v1";

export const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/apple-touch-icon.png",
] as const;

/** Never cached, never served from cache. Prefix match, so /checkout, /checkout/x and /checkoutX are all bypassed. */
export const BYPASS_PREFIXES = [
  "/api/",
  "/admin",
  "/checkout",
  "/cart",
  "/orders",
  "/account",
  "/payment",
  "/webhook",
  "/feed/",
  "/og/",
  "/renew/",
  "/unsubscribe",
  "/dashboard",
  "/staff",
  "/wallet",
  "/auth/",
  "/login",
  "/gift",
] as const;

const STATIC_PREFIXES = ["/_next/static/", "/icons/", "/fonts/"] as const;
const STATIC_EXTENSIONS = [".woff2", ".woff", ".ttf", ".png", ".webp", ".svg", ".ico", ".css", ".js"] as const;

export type RequestClass = "bypass" | "static" | "navigation" | "passthrough";

export function isBypassPath(pathname: string): boolean {
  return BYPASS_PREFIXES.some((p) => pathname.startsWith(p));
}

export function isStaticPath(pathname: string): boolean {
  if (STATIC_PREFIXES.some((p) => pathname.startsWith(p))) return true;
  const lower = pathname.toLowerCase();
  return STATIC_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Classifies one request. Order matters: method and bypass checks run before anything else, so a
 * non-GET or an admin/checkout URL can never reach the cache, even if it looks static.
 */
export function classifyRequest(input: { method: string; pathname: string; mode: string; sameOrigin: boolean }): RequestClass {
  if (!input.sameOrigin) return "passthrough";
  if (input.method.toUpperCase() !== "GET") return "bypass";
  if (isBypassPath(input.pathname)) return "bypass";
  if (input.mode === "navigate") return "navigation";
  if (isStaticPath(input.pathname)) return "static";
  return "passthrough";
}

/** Caches to delete on activate: every older aihaat-* cache. */
export function staleCacheNames(keys: string[], current: string = CACHE_NAME): string[] {
  return keys.filter((k) => k.startsWith("aihaat-") && k !== current);
}
