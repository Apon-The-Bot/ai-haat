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
  return {
    fn: tokens[0],
    ln: tokens[tokens.length - 1],
  };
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

/**
 * Extracts silent background visitor IP & geolocation headers (Cloudflare / Vercel / proxy).
 * Never exposes these guesses into visible UI inputs.
 */
export function extractSilentIpGeo(
  headers: Headers,
  cookies?: { fbp?: string | null; fbc?: string | null; fbclid?: string | null }
): SilentIpGeoSignals {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIpAddress =
    headers.get("cf-connecting-ip")?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    forwarded ||
    null;

  const country =
    headers.get("cf-ipcountry")?.trim() ||
    headers.get("x-vercel-ip-country")?.trim() ||
    null;

  const city =
    headers.get("cf-ipcity")?.trim() ||
    headers.get("x-vercel-ip-city")?.trim() ||
    null;

  const state =
    headers.get("cf-region")?.trim() ||
    headers.get("x-vercel-ip-country-region")?.trim() ||
    null;

  const zipCode =
    headers.get("cf-postal-code")?.trim() ||
    headers.get("x-vercel-ip-postal-code")?.trim() ||
    null;

  let fbc = cookies?.fbc?.trim() || null;
  if (!fbc && cookies?.fbclid?.trim()) {
    fbc = `fb.1.${Date.now()}.${cookies.fbclid.trim()}`;
  }

  return {
    country: country && country !== "XX" ? country : null,
    city: city ? decodeURIComponent(city) : null,
    state: state ? decodeURIComponent(state) : null,
    zipCode,
    clientIpAddress,
    clientUserAgent: headers.get("user-agent")?.trim() || null,
    fbp: cookies?.fbp?.trim() || null,
    fbc,
  };
}

/**
 * Builds Meta CAPI + Browser Pixel user_data with strict conflict resolution:
 * Priority 1: Explicit customer input (always wins, even if differing from IP location).
 * Priority 2: Silent IP fallback ONLY when the customer left that field blank/null.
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

  const email = explicit.email?.trim().toLowerCase();
  if (email) {
    const h = sha256Hex(email);
    capiUserData.em = [h];
    pixelAdvancedMatching.em = h;
  }

  const phone = normalizeBdPhoneDigits(explicit.phone);
  if (phone.length >= 8 && phone.length <= 15) {
    const h = sha256Hex(phone);
    capiUserData.ph = [h];
    pixelAdvancedMatching.ph = h;
  }

  const { fn, ln } = splitNameParts(explicit.fullName);
  if (fn) {
    const h = sha256Hex(fn);
    capiUserData.fn = [h];
    pixelAdvancedMatching.fn = h;
  }
  if (ln) {
    const h = sha256Hex(ln);
    capiUserData.ln = [h];
    pixelAdvancedMatching.ln = h;
  }

  const externalId = explicit.userId?.trim();
  if (externalId) {
    const h = sha256Hex(externalId);
    capiUserData.external_id = [h];
    pixelAdvancedMatching.external_id = h;
  }

  // Priority 1: Explicit customer input -> Priority 2: Silent IP fallback
  const resolvedCountry = normalizeIsoCountry(explicit.country) || normalizeIsoCountry(silentIp?.country);
  if (resolvedCountry) {
    const h = sha256Hex(resolvedCountry);
    capiUserData.country = [h];
    pixelAdvancedMatching.country = h;
  }

  const resolvedCity = cleanToken(explicit.city) || cleanToken(silentIp?.city);
  if (resolvedCity) {
    const h = sha256Hex(resolvedCity);
    capiUserData.ct = [h];
    pixelAdvancedMatching.ct = h;
  }

  const resolvedState = cleanToken(explicit.state) || cleanToken(silentIp?.state);
  if (resolvedState) {
    const h = sha256Hex(resolvedState);
    capiUserData.st = [h];
    pixelAdvancedMatching.st = h;
  }

  const resolvedZip = (explicit.zipCode || silentIp?.zipCode || "").trim().toLowerCase().replace(/\s+/g, "");
  if (resolvedZip) {
    const h = sha256Hex(resolvedZip);
    capiUserData.zp = [h];
    pixelAdvancedMatching.zp = h;
  }

  const ge = normalizeGender(explicit.gender);
  if (ge) {
    const h = sha256Hex(ge);
    capiUserData.ge = [h];
    pixelAdvancedMatching.ge = h;
  }

  const db = normalizeDobYyyymmdd(explicit.dateOfBirth);
  if (db) {
    const h = sha256Hex(db);
    capiUserData.db = [h];
    pixelAdvancedMatching.db = h;
  }

  // Unhashed parameters
  if (silentIp?.clientIpAddress) capiUserData.client_ip_address = silentIp.clientIpAddress;
  if (silentIp?.clientUserAgent) capiUserData.client_user_agent = silentIp.clientUserAgent;
  if (silentIp?.fbc) capiUserData.fbc = silentIp.fbc;
  if (silentIp?.fbp) capiUserData.fbp = silentIp.fbp;

  return { capiUserData, pixelAdvancedMatching };
}
