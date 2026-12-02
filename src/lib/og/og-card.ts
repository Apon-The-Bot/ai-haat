import { createHash } from "node:crypto";
import sharp, { type OverlayOptions } from "sharp";

// Lightweight OG card renderer: sharp composites an SVG layout over the product image.
// No headless browser. Output is a 1200x630 PNG kept small with palette quantisation.

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
const IMAGE_FETCH_TIMEOUT_MS = 3000;
const MAX_SOURCE_BYTES = 3 * 1024 * 1024;
const CACHE_MAX_ENTRIES = 60;
const CACHE_MAX_BYTES = 12 * 1024 * 1024;

export interface OgCardInput {
  title: string;
  priceBDT: number | null;
  regularPriceBDT?: number | null;
  status: "instant" | "in_stock" | "out_of_stock";
  imageUrl?: string | null;
}

const STATUS_LABEL: Record<OgCardInput["status"], { text: string; color: string }> = {
  instant: { text: "Instant Delivery", color: "#22c55e" },
  in_stock: { text: "In Stock", color: "#38bdf8" },
  out_of_stock: { text: "Out of Stock", color: "#f43f5e" },
};

export function escapeSvgText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Splits a title into at most two lines of roughly `width` characters, ellipsising overflow. */
export function clampTitleLines(title: string, width = 30): [string, string] {
  const clean = title.replace(/\s+/g, " ").trim() || "Digital Product";
  if (clean.length <= width) return [clean, ""];
  const cut = clean.lastIndexOf(" ", width);
  const first = clean.slice(0, cut > 10 ? cut : width);
  const rest = clean.slice(first.length).trim();
  const second = rest.length > width ? `${rest.slice(0, width - 1).trimEnd()}…` : rest;
  return [first, second];
}

function formatPrice(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return "মূল্য জানতে ক্লিক করুন";
  return `৳ ${Math.round(amount).toLocaleString("en-US")}`;
}

/** Fetches a product image with a hard timeout. Returns null on any failure (never throws). */
export async function fetchSourceImage(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") || "";
    if (!type.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.byteLength > 0 && buf.byteLength <= MAX_SOURCE_BYTES ? buf : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function cardSvg(input: OgCardInput): string {
  const [l1, l2] = clampTitleLines(input.title);
  const status = STATUS_LABEL[input.status];
  const hasDiscount = input.regularPriceBDT && input.priceBDT && input.regularPriceBDT > input.priceBDT;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b0716"/><stop offset="1" stop-color="#1e1048"/>
    </linearGradient>
  </defs>
  <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#bg)"/>
  <rect x="640" y="80" width="500" height="470" rx="28" fill="#ffffff" fill-opacity="0.06"/>
  <text x="60" y="130" font-family="Arial, sans-serif" font-size="30" font-weight="700" fill="#a78bfa">AI HAAT</text>
  <text x="60" y="250" font-family="Arial, sans-serif" font-size="58" font-weight="800" fill="#ffffff">${escapeSvgText(l1)}</text>
  ${l2 ? `<text x="60" y="318" font-family="Arial, sans-serif" font-size="58" font-weight="800" fill="#ffffff">${escapeSvgText(l2)}</text>` : ""}
  <text x="60" y="420" font-family="Arial, sans-serif" font-size="56" font-weight="800" fill="#facc15">${escapeSvgText(formatPrice(input.priceBDT))}</text>
  ${hasDiscount ? `<text x="60" y="466" font-family="Arial, sans-serif" font-size="28" fill="#94a3b8" text-decoration="line-through">${escapeSvgText(formatPrice(input.regularPriceBDT!))}</text>` : ""}
  <rect x="60" y="500" width="${Math.max(260, status.text.length * 17 + 60)}" height="56" rx="28" fill="${status.color}" fill-opacity="0.18" stroke="${status.color}" stroke-width="2"/>
  <text x="90" y="537" font-family="Arial, sans-serif" font-size="26" font-weight="700" fill="${status.color}">${escapeSvgText(status.text)}</text>
  <text x="60" y="598" font-family="Arial, sans-serif" font-size="24" fill="#cbd5e1">aihaat.shop · Bangladesh</text>
</svg>`;
}

/** Renders the card. Missing or broken images fall back to a branded placeholder. */
export async function renderProductCardPng(input: OgCardInput): Promise<Buffer> {
  const source = await fetchSourceImage(input.imageUrl);
  const composites: OverlayOptions[] =[{ input: Buffer.from(cardSvg(input)), top: 0, left: 0 }];
  if (source) {
    try {
      const thumb = await sharp(source).resize(440, 440, { fit: "contain", background: "#0b0716" }).png().toBuffer();
      composites.push({ input: thumb, top: 95, left: 680 });
    } catch {
      /* undecodable image: keep the placeholder card */
    }
  }
  return sharp({
    create: { width: OG_WIDTH, height: OG_HEIGHT, channels: 3, background: "#0b0716" },
  })
    .composite(composites)
    .png({ compressionLevel: 9, palette: true, quality: 85 })
    .toBuffer();
}

export function ogVersion(parts: Array<string | number | Date | null | undefined>): string {
  const raw = parts.map((p) => (p instanceof Date ? p.toISOString() : String(p ?? ""))).join("|");
  return createHash("sha256").update(raw).digest("hex").slice(0, 12);
}

// Bounded in-memory LRU: evicts oldest entries by count and total bytes.
const cache = new Map<string, Buffer>();
let cacheBytes = 0;

export function getCachedCard(key: string): Buffer | undefined {
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
  }
  return hit;
}

export function setCachedCard(key: string, png: Buffer): void {
  const prev = cache.get(key);
  if (prev) {
    cacheBytes -= prev.byteLength;
    cache.delete(key);
  }
  cache.set(key, png);
  cacheBytes += png.byteLength;
  while (cache.size > CACHE_MAX_ENTRIES || cacheBytes > CACHE_MAX_BYTES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cacheBytes -= cache.get(oldest)!.byteLength;
    cache.delete(oldest);
  }
}
