import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { resolveProductConfiguration } from "@/lib/commerce/resolver";
import { loadProviderAvailabilityMap, resolveProductStockSummary } from "@/lib/commerce/provider-stock";
import { getMetaCatalogItemId } from "@/lib/analytics/meta-catalog-id";
import { readAllMetaCatalogOverrides, resolveProductMetaOverride } from "@/lib/seo/meta-feed-overrides";
import { SITE_URL } from "@/lib/seo";

const CACHE_TTL_MS = 15 * 60 * 1000;
const PRESERVED_ACRONYMS = new Set(["AI", "GPT", "VPN", "IDM", "BDT", "4K", "PC", "OS", "API", "OTT", "PRO", "VIP", "PDF", "USD"]);

export interface MetaFeedCacheEntry {
  xml: string;
  etag: string;
  lastGeneratedAt: string;
  lastModifiedHeader: string;
  itemCount: number;
  productCount: number;
  excludedCount: number;
  draftCount: number;
  skippedInvalidCount: number;
  expiresAt: number;
}

const g = globalThis as typeof globalThis & { __aihaatMetaFeedCache?: MetaFeedCacheEntry | null };

export function invalidateMetaCatalogCache(): void {
  g.__aihaatMetaFeedCache = null;
}

export function getMetaCatalogCacheStats(): Omit<MetaFeedCacheEntry, "xml" | "expiresAt"> | null {
  const c = g.__aihaatMetaFeedCache;
  if (!c) return null;
  const { xml: _xml, expiresAt: _exp, ...rest } = c;
  return rest;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const EMOJI_STRIP_REGEX = new RegExp("[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{FE0F}]", "gu");

export function sanitizeMetaText(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~>#|]/g, " ")
    .replace(EMOJI_STRIP_REGEX, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeMetaTitle(raw: string, maxLen = 150): string {
  let clean = sanitizeMetaText(raw);
  if (!clean) return "Digital Product";
  const letters = clean.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 6 && letters === letters.toUpperCase()) {
    clean = clean
      .split(/\s+/)
      .map((w) =>
        PRESERVED_ACRONYMS.has(w.toUpperCase())
          ? w.toUpperCase()
          : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      )
      .join(" ");
  }
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 3).trim()}...` : clean;
}

export function sanitizeMetaDescription(raw?: string | null, fallback?: string): string {
  const clean = sanitizeMetaText(raw) || sanitizeMetaText(fallback) || "Genuine digital subscription from AI Haat Bangladesh.";
  return clean.length > 5000 ? clean.slice(0, 5000).trim() : clean;
}

export function resolvePublicFeedImageUrl(raw?: string | null): string | null {
  const trimmed = (raw || "").trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:") || trimmed.includes("placeholder-product")) {
    return null;
  }
  const abs = trimmed.startsWith("http://") || trimmed.startsWith("https://")
    ? trimmed
    : `${SITE_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
  try {
    const parsed = new URL(abs);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (SITE_URL.startsWith("https://") && parsed.protocol === "http:" && parsed.host === new URL(SITE_URL).host) {
      parsed.protocol = "https:";
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function mapGoogleProductCategory(category?: string | null): string {
  const lower = (category || "").toLowerCase();
  if (lower.includes("vpn") || lower.includes("security")) return "Software > Computer Software > Antivirus & Security Software";
  if (lower.includes("office") || lower.includes("windows") || lower.includes("pc key")) return "Software > Computer Software > Operating Systems";
  if (lower.includes("design") || lower.includes("creative")) return "Software > Computer Software > Multimedia & Design Software";
  if (lower.includes("gift") || lower.includes("ott")) return "Software > Digital Goods & Currency";
  return "Software > Computer Software";
}

function formatBdtPrice(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)} BDT`;
}

export async function buildMetaCatalogFeed(options?: { forceRefresh?: boolean }): Promise<MetaFeedCacheEntry> {
  const now = Date.now();
  if (!options?.forceRefresh && g.__aihaatMetaFeedCache && g.__aihaatMetaFeedCache.expiresAt > now) {
    return g.__aihaatMetaFeedCache;
  }

  const [products, inactiveOrDraftCount, overrides, providerAvailability] = await Promise.all([
    prisma.product.findMany({
      where: {
        status: "ACTIVE",
        visibility: "PUBLIC",
        archivedAt: null,
        slug: { not: { startsWith: "test-" } },
      },
      include: {
        variations: { orderBy: { sortOrder: "asc" } },
        digitalStocks: { where: { status: "AVAILABLE" }, select: { variationId: true } },
        productSuppliers: {
          where: { isActive: true },
          select: { variationId: true, supplierSku: true, notes: true, updatedAt: true, supplier: { select: { code: true } } },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
    prisma.product.count({
      where: {
        slug: { not: { startsWith: "test-" } },
        OR: [{ status: { not: "ACTIVE" } }, { visibility: { not: "PUBLIC" } }, { archivedAt: { not: null } }],
      },
    }),
    readAllMetaCatalogOverrides(),
    loadProviderAvailabilityMap(),
  ]);

  let excludedCount = 0;
  let skippedInvalidCount = 0;
  const includedProductIds = new Set<string>();
  const itemXmlBlocks: string[] = [];

  for (const product of products) {
    const override = resolveProductMetaOverride(overrides, product);
    if (override.excludeFromMetaFeed) {
      excludedCount++;
      continue;
    }

    const imageUrl = resolvePublicFeedImageUrl(product.image);
    if (!imageUrl) {
      skippedInvalidCount++;
      continue;
    }

    let galleryUrls: string[] = [];
    try {
      const parsed = JSON.parse(product.gallery || "[]");
      if (Array.isArray(parsed)) {
        galleryUrls = parsed.map((u) => resolvePublicFeedImageUrl(String(u))).filter((u): u is string => Boolean(u && u !== imageUrl)).slice(0, 10);
      }
    } catch {}

    const stockSummary = resolveProductStockSummary(product, providerAvailability);
    const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
    const baseTitle = sanitizeMetaTitle(override.metaTitle || product.name, 150);
    const description = sanitizeMetaDescription(
      override.metaDescription || product.shortDesc || product.descriptionEnglish || product.descriptionBangla,
      `${baseTitle} available in BDT at AI Haat Bangladesh.`
    );
    const categorySlug = (product.category || "digital-products").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "digital-products";
    const deliveryLabel = product.fulfillmentType === "AUTO_STOCK" || (product.deliverySla || "").toLowerCase().includes("instant") ? "instant" : "manual";
    const googleCategory = mapGoogleProductCategory(product.category);

    const targets = product.variations.length > 0 ? product.variations : [null];
    for (const variation of targets) {
      const resolved = resolveProductConfiguration(product, variation);
      if (!Number.isFinite(resolved.regularPriceBDT) || resolved.regularPriceBDT <= 0 || !Number.isFinite(resolved.priceBDT) || resolved.priceBDT <= 0) {
        skippedInvalidCount++;
        continue;
      }

      const itemId = getMetaCatalogItemId(product.id, variation?.id);
      const itemTitle = variation ? sanitizeMetaTitle(`${baseTitle} - ${variation.name}`, 150) : baseTitle;
      const varInStock = variation ? (stockSummary.variationStockMap.get(variation.id)?.inStock ?? variation.inStock) : true;
      const availability = stockSummary.isProdInStock && varInStock ? "in stock" : "out of stock";
      const hasSale = resolved.salePriceBDT !== null && resolved.salePriceBDT > 0 && resolved.salePriceBDT < resolved.regularPriceBDT;

      includedProductIds.add(product.id);
      itemXmlBlocks.push([
        "    <item>",
        `      <g:id>${escapeXml(itemId)}</g:id>`,
        ...(variation ? [`      <g:item_group_id>${escapeXml(product.id)}</g:item_group_id>`] : []),
        `      <g:title>${escapeXml(itemTitle)}</g:title>`,
        `      <g:description>${escapeXml(description)}</g:description>`,
        `      <g:link>${escapeXml(productUrl)}</g:link>`,
        `      <g:image_link>${escapeXml(imageUrl)}</g:image_link>`,
        ...galleryUrls.map((gUrl) => `      <g:additional_image_link>${escapeXml(gUrl)}</g:additional_image_link>`),
        `      <g:availability>${availability}</g:availability>`,
        `      <g:condition>new</g:condition>`,
        `      <g:price>${formatBdtPrice(resolved.regularPriceBDT)}</g:price>`,
        ...(hasSale ? [`      <g:sale_price>${formatBdtPrice(resolved.salePriceBDT!)}</g:sale_price>`] : []),
        `      <g:brand>AI Haat</g:brand>`,
        `      <g:google_product_category>${escapeXml(googleCategory)}</g:google_product_category>`,
        `      <g:product_type>${escapeXml(sanitizeMetaText(product.category) || "Digital Products")}</g:product_type>`,
        `      <g:custom_label_0>${escapeXml(categorySlug)}</g:custom_label_0>`,
        `      <g:custom_label_1>${deliveryLabel}</g:custom_label_1>`,
        "    </item>",
      ].join("\n"));
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    "    <title>AI Haat Meta Commerce Product Catalog</title>",
    `    <link>${escapeXml(SITE_URL)}</link>`,
    "    <description>Active storefront digital products and subscriptions from AI Haat Bangladesh (BDT).</description>",
    ...itemXmlBlocks,
    "  </channel>",
    "</rss>",
  ].join("\n");

  const generatedDate = new Date();
  const entry: MetaFeedCacheEntry = {
    xml,
    etag: `"meta-feed-${createHash("sha256").update(xml).digest("hex").slice(0, 16)}"`,
    lastGeneratedAt: generatedDate.toISOString(),
    lastModifiedHeader: generatedDate.toUTCString(),
    itemCount: itemXmlBlocks.length,
    productCount: includedProductIds.size,
    excludedCount,
    draftCount: inactiveOrDraftCount,
    skippedInvalidCount,
    expiresAt: now + CACHE_TTL_MS,
  };
  g.__aihaatMetaFeedCache = entry;
  return entry;
}
