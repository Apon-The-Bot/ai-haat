import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COUNTRY_RE = /^[A-Z]{2}$/;
const cache = new Map<string, { country: string | null; at: number }>();
const TTL_MS = 6 * 60 * 60 * 1000;

function clientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = (forwarded || req.headers.get("x-real-ip") || "").replace(/^::ffff:/i, "");
  return ip && !/^(127\.|::1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ? ip : null;
}

/**
 * Returns the visitor's ISO country code from their IP, for first-visit language and currency defaults.
 * The IP is only used for this lookup and the short-lived cache; it is not stored.
 */
export async function GET(req: NextRequest) {
  const ip = clientIp(req);
  if (!ip) return NextResponse.json({ country: null });

  const hit = cache.get(ip);
  if (hit && Date.now() - hit.at < TTL_MS) return NextResponse.json({ country: hit.country });

  let country: string | null = null;
  try {
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, {
      signal: AbortSignal.timeout(2000),
      headers: { Accept: "text/plain" },
    });
    const text = (await res.text()).trim().toUpperCase();
    country = res.ok && COUNTRY_RE.test(text) ? text : null;
  } catch {
    country = null;
  }
  cache.set(ip, { country, at: Date.now() });
  if (cache.size > 5000) cache.clear();
  return NextResponse.json({ country });
}
