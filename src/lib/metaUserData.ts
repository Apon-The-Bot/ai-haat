import { createHash } from "node:crypto";
import type { MetaCapiUserData } from "./analytics/types";
import { normalizeBdPhoneDigits } from "./profile-verification";

export interface SilentIpGeoSignals {
  country?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  clientIpAddress?: string | null;
  clientUserAgent?: string | null;
  fbp?: string | null;
  fbc?: string | null;
}

export interface ExplicitUserProfileInput {
  userId?: string | null;
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
}

interface CachedGeoEntry {
  country: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  expiresAt: number;
}

const GEO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const GEO_CACHE_MAX_ENTRIES = 3000;
const geoCache = new Map<string, CachedGeoEntry>();

const BOT_OR_PREFETCH_UA_REGEX =
  /(?:bot|crawl|spider|slurp|curl|wget|headless|lighthouse|pingdom|uptimerobot|facebookexternalhit|bytespider|ahrefsbot|semrushbot|mj12bot|petalbot)/i;

export function isBotOrCrawler(headers: Headers): boolean {
  const purpose = (headers.get("purpose") || headers.get("sec-purpose") || "").toLowerCase();
  if (purpose.includes("prefetch")) return true;
  const ua = headers.get("user-agent") || "";
  return BOT_OR_PREFETCH_UA_REGEX.test(ua);
}

export function sha256Hex(normalized: string): string {
  return createHash("sha256").update(normalized).digest("hex");
}

function cleanToken(value?: string | null): string {
  return (value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, "");
}

function splitNameParts(fullName?: string | null): { fn?: string; ln?: string } {
  const cleaned = (fullName || "").trim().toLowerCase();
  if (!cleaned) return {};
  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.replace(/[\d!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, ""))
    .filter(Boolean);
  if (tokens.length === 0) return {};
  if (tokens.length === 1) return { fn: tokens[0] };
  return { fn: tokens[0], ln: tokens[tokens.length - 1] };
}

function normalizeIsoCountry(value?: string | null): string {
  const raw = (value || "").trim().toLowerCase();
  if (!raw) return "";
  if (raw === "bangladesh" || raw === "bd") return "bd";
  if (/^[a-z]{2}$/.test(raw)) return raw;
  return raw.slice(0, 2);
}

function normalizeGender(value?: string | null): "m" | "f" | null {
  const raw = (value || "").trim().toLowerCase();
  if (raw === "male" || raw === "m") return "m";
  if (raw === "female" || raw === "f") return "f";
  return null;
}

function normalizeDobYyyymmdd(value?: string | null): string {
  const digits = (value || "").replace(/\D/g, "");
  return /^\d{8}$/.test(digits) ? digits : "";
}

export function isPrivateOrLoopbackIp(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^::ffff:/i, "");
  if (!ip) return true;
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0" || ip === "localhost") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) return true;
  const match172 = ip.match(/^172\.(\d+)\./);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  const lower = ip.toLowerCase();
  if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:")) return true;
  return false;
}

/**
 * Hostinger Proxy-Aware IP Extraction:
 * Checks x-forwarded-for (first valid public IP), then x-real-ip, then optional remoteAddress.
 */
export function extractHostingerClientIp(
  headers: Headers,
  remoteAddress?: string | null
): string | null {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    for (const part of xff.split(",")) {
      const candidate = part.trim().replace(/^::ffff:/i, "");
      if (candidate && !isPrivateOrLoopbackIp(candidate)) return candidate;
    }
  }
  const xRealIp = headers.get("x-real-ip")?.trim().replace(/^::ffff:/i, "");
  if (xRealIp && !isPrivateOrLoopbackIp(xRealIp)) return xRealIp;

  const remote = remoteAddress?.trim().replace(/^::ffff:/i, "");
  if (remote && !isPrivateOrLoopbackIp(remote)) return remote;

  return null;
}

/**
 * Silent GeoIP lookup via ipwho.is/<ip> with 24-hour in-memory caching by IP.
 */
export async function lookupGeoByIp(ip: string | null): Promise<{
  country: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
}> {
  if (!ip || isPrivateOrLoopbackIp(ip)) {
    return { country: null, city: null, state: null, zipCode: null };
  }

  const now = Date.now();
  const cached = geoCache.get(ip);
  if (cached) {
    geoCache.delete(ip);
    if (cached.expiresAt > now) {
      geoCache.set(ip, cached);
      return {
        country: cached.country,
        city: cached.city,
        state: cached.state,
        zipCode: cached.zipCode,
      };
    }
  }

  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (!res.ok) return { country: null, city: null, state: null, zipCode: null };
    const data = (await res.json()) as {
      success?: boolean;
      country_code?: string;
      city?: string;
      region?: string;
      postal?: string;
    };
    if (!data?.success) return { country: null, city: null, state: null, zipCode: null };

    const entry: CachedGeoEntry = {
      country: data.country_code?.trim() || null,
      city: data.city?.trim() || null,
      state: data.region?.trim() || null,
      zipCode: data.postal?.trim() || null,
      expiresAt: now + GEO_CACHE_TTL_MS,
    };
    if (geoCache.size >= GEO_CACHE_MAX_ENTRIES) {
      const oldestKey = geoCache.keys().next().value;
      if (oldestKey !== undefined) geoCache.delete(oldestKey);
    }
    geoCache.set(ip, entry);
    return {
      country: entry.country,
      city: entry.city,
      state: entry.state,
      zipCode: entry.zipCode,
    };
  } catch {
    return { country: null, city: null, state: null, zipCode: null };
  }
}

export async function resolveSilentIpGeo(
  headers: Headers,
  cookies?: { fbp?: string | null; fbc?: string | null; fbclid?: string | null },
  remoteAddress?: string | null
): Promise<SilentIpGeoSignals> {
  if (isBotOrCrawler(headers)) {
    return {
      country: null,
      city: null,
      state: null,
      zipCode: null,
      clientIpAddress: null,
      clientUserAgent: null,
      fbp: null,
      fbc: null,
    };
  }

  const clientIpAddress = extractHostingerClientIp(headers, remoteAddress);
  const geo = await lookupGeoByIp(clientIpAddress);

  let fbc = cookies?.fbc?.trim() || null;
  if (!fbc && cookies?.fbclid?.trim()) {
    fbc = `fb.1.${Date.now()}.${cookies.fbclid.trim()}`;
  }

  return {
    country: geo.country,
    city: geo.city,
    state: geo.state,
    zipCode: geo.zipCode,
    clientIpAddress,
    clientUserAgent: headers.get("user-agent")?.trim() || null,
    fbp: cookies?.fbp?.trim() || null,
    fbc,
  };
}

/**
 * Priority 1: Explicit customer input (always wins).
 * Priority 2: Silent cached IP fallback ONLY when the customer left that field blank/null.
 */
export function buildMetaUserData(
  explicit: ExplicitUserProfileInput,
  silentIp?: SilentIpGeoSignals
): {
  capiUserData: MetaCapiUserData;
  pixelAdvancedMatching: Record<string, string>;
} {
  const capiUserData: MetaCapiUserData = {};
  const pixelAdvancedMatching: Record<string, string> = {};

  const setHashed = (
    key: Exclude<keyof MetaCapiUserData, "client_ip_address" | "client_user_agent" | "fbp" | "fbc">,
    normalized: string | null | undefined
  ) => {
    if (!normalized) return;
    const h = sha256Hex(normalized);
    capiUserData[key] = [h];
    pixelAdvancedMatching[key] = h;
  };

  setHashed("em", explicit.email?.trim().toLowerCase());
  const phone = normalizeBdPhoneDigits(explicit.phone);
  if (phone.length >= 8 && phone.length <= 15) setHashed("ph", phone);

  const { fn, ln } = splitNameParts(explicit.fullName);
  setHashed("fn", fn);
  setHashed("ln", ln);
  setHashed("external_id", explicit.userId?.trim());

  // Priority 1: Explicit customer input -> Priority 2: Silent IP fallback
  setHashed("country", normalizeIsoCountry(explicit.country) || normalizeIsoCountry(silentIp?.country));
  setHashed("ct", cleanToken(explicit.city) || cleanToken(silentIp?.city));
  setHashed("st", cleanToken(explicit.state) || cleanToken(silentIp?.state));
  setHashed(
    "zp",
    (explicit.zipCode || silentIp?.zipCode || "").trim().toLowerCase().replace(/\s+/g, "")
  );
  setHashed("ge", normalizeGender(explicit.gender));
  setHashed("db", normalizeDobYyyymmdd(explicit.dateOfBirth));

  if (silentIp?.clientIpAddress) capiUserData.client_ip_address = silentIp.clientIpAddress;
  if (silentIp?.clientUserAgent) capiUserData.client_user_agent = silentIp.clientUserAgent;
  if (silentIp?.fbc) capiUserData.fbc = silentIp.fbc;
  if (silentIp?.fbp) capiUserData.fbp = silentIp.fbp;

  return { capiUserData, pixelAdvancedMatching };
}
