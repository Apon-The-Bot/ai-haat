// Pure, never-throwing attribution extractor for order creation.
// Inputs: the raw Cookie header, the validated checkout payload, and the GA4 measurement id.
// Output: sanitized fields ready to spread into prisma.order.create. Failures degrade to null.

import { readCookie, readGa4Identifiers } from "./ga-cookies.ts";
import { classifyReferrer, isExcludedReferrer } from "./referrer-rules.ts";

export const FIRST_TOUCH_COOKIE = "aihaat_first_touch";
export const LAST_TOUCH_COOKIE = "aihaat_last_touch";

const MAX_ID_LEN = 120;
const MAX_URL_LEN = 255;

const TOUCH_TEXT_KEYS = [
  "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm",
  "fbclid", "gclid", "gbraid", "wbraid", "ttclid", "ref", "landingPage", "referrer",
] as const;

export type TouchKey = (typeof TOUCH_TEXT_KEYS)[number];
export type AttributionTouch = Partial<Record<TouchKey, string>> & { timestamp?: number };

export interface OrderAttribution {
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  fbclid: string | null;
  gclid: string | null;
  landingPage: string | null;
  referrer: string | null;
  attributionData: { firstTouch: AttributionTouch | null; lastTouch: AttributionTouch | null } | null;
  ga4ClientId: string | null;
  ga4SessionId: string | null;
}

/** Strips tags and control characters, trims, and caps length. Non-strings become undefined. */
export function sanitizeText(value: unknown, maxLen = MAX_ID_LEN): string | undefined {
  if (typeof value !== "string") return undefined;
  const clean = value
    .replace(/<[^>]*>?/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim();
  if (!clean) return undefined;
  return clean.slice(0, maxLen);
}

/** Keeps only known string keys; timestamp must be a finite number. Never throws. */
export function sanitizeTouch(raw: unknown): AttributionTouch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const out: AttributionTouch = {};
  for (const key of TOUCH_TEXT_KEYS) {
    const maxLen = key === "landingPage" || key === "referrer" ? MAX_URL_LEN : MAX_ID_LEN;
    const value = sanitizeText(src[key], maxLen);
    if (value) out[key] = value;
  }
  if (typeof src.timestamp === "number" && Number.isFinite(src.timestamp)) out.timestamp = src.timestamp;
  return Object.keys(out).length > 0 ? out : null;
}

/** Parses a cookie JSON touch. Malformed JSON degrades to null. */
export function parseTouchCookie(raw: string | null | undefined): AttributionTouch | null {
  if (!raw) return null;
  try {
    return sanitizeTouch(JSON.parse(raw));
  } catch {
    return null;
  }
}

function hasCampaignSignal(t: AttributionTouch | null): boolean {
  return !!t && !!(t.utmSource || t.utmCampaign || t.fbclid || t.gclid || t.gbraid || t.wbraid || t.ttclid);
}

function isId(value: unknown, pattern: RegExp): value is string {
  return typeof value === "string" && pattern.test(value);
}

/** Builds the order attribution from payload and cookie fallbacks. Never throws. */
export function extractOrderAttribution(input: {
  cookieHeader?: string | null;
  payload?: unknown;
  ga4MeasurementId?: string | null;
}): OrderAttribution {
  const empty: OrderAttribution = {
    utmSource: null, utmMedium: null, utmCampaign: null, fbclid: null, gclid: null,
    landingPage: null, referrer: null, attributionData: null, ga4ClientId: null, ga4SessionId: null,
  };
  try {
    const body = (input.payload && typeof input.payload === "object" ? input.payload : {}) as Record<string, unknown>;
    const cookieHeader = typeof input.cookieHeader === "string" ? input.cookieHeader : null;

    // Flat payload fields form a last-touch candidate; the attribution object is preferred when present.
    const flatTouch = sanitizeTouch({
      utmSource: body.utmSource, utmMedium: body.utmMedium, utmCampaign: body.utmCampaign,
      utmContent: body.utmContent, utmTerm: body.utmTerm, landingPage: body.landingPage, referrer: body.referrer,
    });
    const payloadAttribution = (body.attribution && typeof body.attribution === "object" ? body.attribution : {}) as Record<string, unknown>;
    const payloadLast = sanitizeTouch(payloadAttribution.lastTouch) ?? flatTouch;
    const payloadFirst = sanitizeTouch(payloadAttribution.firstTouch);

    const cookieLast = parseTouchCookie(readCookie(cookieHeader, LAST_TOUCH_COOKIE));
    const cookieFirst = parseTouchCookie(readCookie(cookieHeader, FIRST_TOUCH_COOKIE));

    // A payload without a campaign signal (e.g. only a gateway referrer) must not replace the stored last-touch.
    const lastTouch = hasCampaignSignal(payloadLast) ? payloadLast : (cookieLast ?? payloadLast);
    // First-touch is written once by the browser cookie; it wins over any client-sent copy.
    const firstTouch = cookieFirst ?? payloadFirst;

    // Last-touch non-direct wins; fall back to first-touch so a later direct return keeps the paid click.
    const chosen = hasCampaignSignal(lastTouch) ? lastTouch : hasCampaignSignal(firstTouch) ? firstTouch : lastTouch;

    let utmSource = chosen?.utmSource ?? null;
    if (!utmSource && chosen?.referrer && !isExcludedReferrer(chosen.referrer)) {
      utmSource = classifyReferrer(chosen.referrer).source;
    }

    const ga4 = readGa4Identifiers(cookieHeader, input.ga4MeasurementId);
    const payloadClient = typeof body.ga4ClientId === "string" ? body.ga4ClientId.trim() : "";
    const payloadSession = typeof body.ga4SessionId === "string" ? body.ga4SessionId.trim() : "";

    const hasTouch = !!(lastTouch || firstTouch);
    return {
      utmSource,
      utmMedium: chosen?.utmMedium ?? (utmSource && !chosen?.utmSource ? classifyReferrer(chosen?.referrer).medium : null),
      utmCampaign: chosen?.utmCampaign ?? null,
      fbclid: firstDefined([lastTouch, cookieLast, firstTouch], "fbclid"),
      gclid: firstDefined([lastTouch, cookieLast, firstTouch], "gclid"),
      landingPage: (lastTouch ?? firstTouch)?.landingPage ?? null,
      referrer: (lastTouch ?? firstTouch)?.referrer ?? null,
      attributionData: hasTouch ? { firstTouch: firstTouch ?? null, lastTouch: lastTouch ?? null } : null,
      ga4ClientId: isId(payloadClient, /^\d+\.\d+$/) ? payloadClient : ga4.ga4ClientId,
      ga4SessionId: isId(payloadSession, /^\d{6,12}$/) ? payloadSession : ga4.ga4SessionId,
    };
  } catch {
    return empty;
  }
}

/** First non-empty click id across candidate touches (payload, stored last, stored first). */
function firstDefined(touches: Array<AttributionTouch | null>, key: "fbclid" | "gclid"): string | null {
  for (const t of touches) {
    if (t && t[key]) return t[key] as string;
  }
  return null;
}
