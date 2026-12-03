import type { Product } from "@/types";
import type { PublishedBlogItem } from "@/lib/blog/posts";
import { SITE_URL } from "@/lib/seo";

/**
 * Converts clean key-value specifications into Schema.org PropertyValue entries.
 */
export function buildProductAdditionalProperties(
  specs?: Record<string, string> | null
): Array<{ "@type": "PropertyValue"; name: string; value: string }> {
  if (!specs || typeof specs !== "object") return [];
  const props: Array<{ "@type": "PropertyValue"; name: string; value: string }> = [];

  for (const [key, rawVal] of Object.entries(specs)) {
    const cleanKey = key.trim();
    const cleanVal = String(rawVal || "").trim();
    if (!cleanKey || !cleanVal || /^\d+$/.test(cleanKey)) continue;
    props.push({
      "@type": "PropertyValue",
      name: cleanKey,
      value: cleanVal,
    });
  }
  return props.slice(0, 12);
}

/**
 * Maps related buying guides into Schema.org Article references on Product JSON-LD.
 */
export function buildProductSubjectOfArticles(
  relatedBlogs: PublishedBlogItem[]
): Array<{ "@type": "Article"; name: string; url: string }> {
  return relatedBlogs.slice(0, 3).map((b) => ({
    "@type": "Article",
    name: b.title,
    url: `${SITE_URL}/blog/${encodeURIComponent(b.slug)}`,
  }));
}

/**
 * Picks up to `limit` verified product records linked from a blog post.
 */
export function resolveMentionedProducts(
  slugs: string[],
  allProducts: Product[],
  limit = 6
): Product[] {
  if (!slugs.length || !allProducts.length) return [];
  const bySlug = new Map(allProducts.map((p) => [p.slug.toLowerCase(), p]));
  const matched: Product[] = [];
  for (const slug of slugs) {
    const hit = bySlug.get(slug.toLowerCase());
    if (hit) matched.push(hit);
    if (matched.length >= limit) break;
  }
  return matched;
}

const BRAND_PATTERNS: Array<[RegExp, string]> = [
  [/chatgpt|openai|sora|dall[\s-]?e/i, "OpenAI"],
  [/claude|anthropic/i, "Anthropic"],
  [/midjourney/i, "Midjourney"],
  [/gemini|google one|youtube|google/i, "Google"],
  [/windows|office|microsoft|copilot|xbox|visual studio/i, "Microsoft"],
  [/nordvpn/i, "Nord Security"],
  [/expressvpn/i, "ExpressVPN"],
  [/surfshark/i, "Surfshark"],
  [/canva/i, "Canva"],
  [/netflix/i, "Netflix"],
  [/spotify/i, "Spotify"],
  [/adobe|photoshop|illustrator|premiere/i, "Adobe"],
  [/grammarly/i, "Grammarly"],
  [/perplexity/i, "Perplexity"],
  [/cursor/i, "Anysphere"],
  [/github/i, "GitHub"],
  [/capcut/i, "CapCut"],
  [/notion/i, "Notion"],
  [/steam/i, "Valve"],
  [/playstation|psn/i, "Sony"],
];

/**
 * Returns the product's real manufacturer brand, or null when it cannot be identified.
 * AI Haat is the seller, never the brand of third-party products.
 */
export function resolveProductBrand(name: string): { "@type": "Brand"; name: string } | null {
  for (const [pattern, brand] of BRAND_PATTERNS) {
    if (pattern.test(name)) return { "@type": "Brand", name: brand };
  }
  return null;
}

/**
 * Builds AggregateRating only from approved review records that are actually present.
 * Stored rating/ratingCount columns are ignored because seeds may have filled them.
 */
export function buildAggregateRatingFromReviews(
  reviews?: Array<{ rating?: number | null }> | null
): Record<string, unknown> | null {
  const ratings = (reviews || [])
    .map((r) => Number(r.rating))
    .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);
  if (ratings.length === 0) return null;
  const avg = ratings.reduce((sum, n) => sum + n, 0) / ratings.length;
  return {
    "@type": "AggregateRating",
    ratingValue: Number(avg.toFixed(1)),
    reviewCount: ratings.length,
    bestRating: 5,
    worstRating: 1,
  };
}
