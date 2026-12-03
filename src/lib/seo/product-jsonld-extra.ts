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
