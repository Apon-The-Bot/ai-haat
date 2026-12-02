import { createHash } from "node:crypto";
import { loadCatalogFeedInputs } from "@/lib/seo/catalog-feed-shared";
import { prisma } from "@/lib/prisma";
import { resolveProductConfiguration } from "@/lib/commerce/resolver";
import { loadProviderAvailabilityMap, resolveProductStockSummary } from "@/lib/commerce/provider-stock";
import { getMetaCatalogItemId } from "@/lib/analytics/meta-catalog-id";
import { readAllMetaCatalogOverrides, resolveProductMetaOverride } from "@/lib/seo/meta-feed-overrides";
import { SITE_URL } from "@/lib/seo";
import {
  escapeXml,
  mapGoogleProductCategory,
  resolvePublicFeedImageUrl,
  sanitizeMetaDescription,
  sanitizeMetaText,
  sanitizeMetaTitle,
} from "@/lib/seo/meta-feed";

// Shares product visibility, BDT price and stock rules with /feed/meta.xml.
// Its cache is cleared through invalidateMetaCatalogCache(), which also clears this feed.

const CACHE_TTL_MS = 15 * 60 * 1000;
const BRAND = "AI Haat";

export interface GoogleFeedCacheEntry {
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

const g = globalThis as typeof globalThis & { __aihaatGoogleFeedCache?: GoogleFeedCacheEntry | null };

export function invalidateGoogleFeedCache(): void {
  g.__aihaatGoogleFeedCache = null;
}

export function getGoogleFeedCacheStats(): Omit<GoogleFeedCacheEntry, "xml" | "expiresAt"> | null {
  const c = g.__aihaatGoogleFeedCache;
  if (!c) return null;
  const { xml: _xml, expiresAt: _exp, ...rest } = c;
  return rest;
}

/** Google Merchant Center requires https image links. */
function httpsOnly(url: string | null): string | null {
  return url && url.startsWith("https://") ? url : null;
}

function formatBdt(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)} BDT`;
}

export async function buildGoogleMerchantFeed(options?: { forceRefresh?: boolean }): Promise<GoogleFeedCacheEntry> {
  const now = Date.now();
  if (!options?.forceRefresh && g.__aihaatGoogleFeedCache && g.__aihaatGoogleFeedCache.expiresAt > now) {
    return g.__aihaatGoogleFeedCache;
  }

  const { products, draftCount, overrides, providerAvailability } = await loadCatalogFeedInputs();

  let excludedCount = 0;
  let skippedInvalidCount = 0;
  const includedProductIds = new Set<string>();
  const itemBlocks: string[] = [];

  for (const product of products) {
    const override = resolveProductMetaOverride(overrides, product);
    if (override.excludeFromMetaFeed) {
      excludedCount++;
      continue;
    }

    const imageUrl = httpsOnly(resolvePublicFeedImageUrl(product.image));
    if (!imageUrl) {
      skippedInvalidCount++;
      continue;
    }

    let galleryUrls: string[] = [];
    try {
      const parsed = JSON.parse(product.gallery || "[]");
      if (Array.isArray(parsed)) {
        galleryUrls = parsed
          .map((u) => httpsOnly(resolvePublicFeedImageUrl(String(u))))
          .filter((u): u is string => Boolean(u && u !== imageUrl))
          .slice(0, 10);
      }
    } catch {
      /* malformed gallery JSON: skip extra images */
    }

    const stockSummary = resolveProductStockSummary(product, providerAvailability);
    const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
    const baseTitle = sanitizeMetaTitle(override.metaTitle || product.name, 150);
    const description = sanitizeMetaDescription(
      override.metaDescription || product.shortDesc || product.descriptionEnglish || product.descriptionBangla,
      `${baseTitle} available in BDT at ${BRAND}.`
    );
    const categorySlug =
      (product.category || "digital-products").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") ||
      "digital-products";
    const deliveryMode =
      product.fulfillmentType === "AUTO_STOCK" || (product.deliverySla || "").toLowerCase().includes("instant")
        ? "instant"
        : "manual";
    const googleCategory = mapGoogleProductCategory(product.category);
    const productType = sanitizeMetaText(product.category) || "Digital Products";

    const targets = product.variations.length > 0 ? product.variations : [null];
    for (const variation of targets) {
      const resolved = resolveProductConfiguration(product, variation);
      if (
        !Number.isFinite(resolved.regularPriceBDT) || resolved.regularPriceBDT <= 0 ||
        !Number.isFinite(resolved.priceBDT) || resolved.priceBDT <= 0
      ) {
        skippedInvalidCount++;
        continue;
      }

      const itemId = getMetaCatalogItemId(product.id, variation?.id);
      const itemTitle = variation ? sanitizeMetaTitle(`${baseTitle} - ${variation.name}`, 150) : baseTitle;
      const varInStock = variation ? (stockSummary.variationStockMap.get(variation.id)?.inStock ?? variation.inStock) : true;
      const availability = stockSummary.isProdInStock && varInStock ? "in_stock" : "out_of_stock";
      const hasSale =
        resolved.salePriceBDT !== null && resolved.salePriceBDT > 0 && resolved.salePriceBDT < resolved.regularPriceBDT;

      includedProductIds.add(product.id);
      itemBlocks.push([
        "    <item>",
        `      <g:id>${escapeXml(itemId)}</g:id>`,
        ...(variation ? [`      <g:item_group_id>${escapeXml(product.id)}</g:item_group_id>`] : []),
        `      <g:title>${escapeXml(itemTitle)}</g:title>`,
        `      <g:description>${escapeXml(description)}</g:description>`,
        `      <g:link>${escapeXml(productUrl)}</g:link>`,
        `      <g:image_link>${escapeXml(imageUrl)}</g:image_link>`,
        ...galleryUrls.map((u) => `      <g:additional_image_link>${escapeXml(u)}</g:additional_image_link>`),
        `      <g:availability>${availability}</g:availability>`,
        `      <g:condition>new</g:condition>`,
        `      <g:price>${formatBdt(resolved.regularPriceBDT)}</g:price>`,
        ...(hasSale ? [`      <g:sale_price>${formatBdt(resolved.salePriceBDT!)}</g:sale_price>`] : []),
        `      <g:brand>${escapeXml(BRAND)}</g:brand>`,
        `      <g:identifier_exists>no</g:identifier_exists>`,
        `      <g:google_product_category>${escapeXml(googleCategory)}</g:google_product_category>`,
        `      <g:product_type>${escapeXml(productType)}</g:product_type>`,
        "      <g:shipping>",
        "        <g:country>BD</g:country>",
        "        <g:service>Digital Delivery</g:service>",
        "        <g:price>0 BDT</g:price>",
        "      </g:shipping>",
        `      <g:custom_label_0>${escapeXml(categorySlug)}</g:custom_label_0>`,
        `      <g:custom_label_1>${deliveryMode}</g:custom_label_1>`,
        "    </item>",
      ].join("\n"));
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    `    <title>${escapeXml(BRAND)} Google Merchant Product Feed</title>`,
    `    <link>${escapeXml(SITE_URL)}</link>`,
    "    <description>Active storefront digital products from AI Haat Bangladesh (BDT).</description>",
    ...itemBlocks,
    "  </channel>",
    "</rss>",
  ].join("\n");

  const generatedAt = new Date();
  const entry: GoogleFeedCacheEntry = {
    xml,
    etag: `"google-feed-${createHash("sha256").update(xml).digest("hex").slice(0, 16)}"`,
    lastGeneratedAt: generatedAt.toISOString(),
    lastModifiedHeader: generatedAt.toUTCString(),
    itemCount: itemBlocks.length,
    productCount: includedProductIds.size,
    excludedCount,
    draftCount,
    skippedInvalidCount,
    expiresAt: now + CACHE_TTL_MS,
  };
  g.__aihaatGoogleFeedCache = entry;
  return entry;
}
