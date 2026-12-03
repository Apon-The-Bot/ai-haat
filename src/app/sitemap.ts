import type { MetadataRoute } from "next";
import { getAllProducts } from "@/lib/products-db";
import { PRODUCTS } from "@/data/products";
import { getPublishedBlogs, resolveBlogIsoTimestamp } from "@/lib/blog/posts";
import { legalDocuments } from "@/lib/legal/documents";
import { SITE_URL } from "@/lib/seo";
import { CATEGORY_LANDINGS } from "@/lib/seo/categories";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

// lastModified is set only where a real modification date exists (blog posts).
// Stamping every URL with the request time teaches crawlers to ignore lastmod entirely.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/shop`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/compare`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/blog`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/gift-cards`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/proofs`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/product-request`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/order-tracking`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/legal`, changeFrequency: "monthly", priority: 0.5 },
  ];

  const categoryRoutes: MetadataRoute.Sitemap = CATEGORY_LANDINGS.map((c) => ({
    url: `${baseUrl}/category/${c.slug}`,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  const legalRoutes: MetadataRoute.Sitemap = legalDocuments.map((doc) => ({
    url: `${baseUrl}/legal/${encodeURIComponent(doc.slug)}`,
    changeFrequency: "monthly",
    priority: 0.4,
  }));

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const dbProducts = await getAllProducts();
    const productsList = dbProducts && dbProducts.length > 0 ? dbProducts : PRODUCTS;
    const seenSlugs = new Set<string>();
    productRoutes = productsList
      .filter((p) => {
        if (!p.slug || p.slug.startsWith("test-") || seenSlugs.has(p.slug)) return false;
        seenSlugs.add(p.slug);
        return true;
      })
      .map((p) => ({
        url: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
        changeFrequency: "daily",
        priority: p.isFeatured || p.isBestProduct || p.isBestSelling ? 0.9 : 0.8,
      }));
  } catch (err) {
    console.warn("[Sitemap Product Fetch Error, fallback to static PRODUCTS]:", err);
    productRoutes = PRODUCTS.map((p) => ({
      url: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
      changeFrequency: "daily",
      priority: p.isFeatured || p.isBestProduct ? 0.9 : 0.8,
    }));
  }

  const blogs = await getPublishedBlogs();
  const blogRoutes: MetadataRoute.Sitemap = blogs.map((b) => ({
    url: `${baseUrl}/blog/${encodeURIComponent(b.slug)}`,
    lastModified: new Date(resolveBlogIsoTimestamp(b.updatedAt || b.createdAt, b.date)),
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  return [...staticRoutes, ...categoryRoutes, ...legalRoutes, ...productRoutes, ...blogRoutes];
}
