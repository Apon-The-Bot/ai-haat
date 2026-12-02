import type { MetadataRoute } from "next";
import { getAllProducts } from "@/lib/products-db";
import { PRODUCTS } from "@/data/products";
import { getPublishedBlogs, resolveBlogIsoTimestamp } from "@/lib/blog/posts";
import { legalDocuments } from "@/lib/legal/documents";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/compare`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/gift-cards`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/proofs`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/product-request`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/order-tracking`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/legal`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
  ];

  const legalRoutes: MetadataRoute.Sitemap = legalDocuments.map((doc) => ({
    url: `${baseUrl}/legal/${encodeURIComponent(doc.slug)}`,
    lastModified: now,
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
        lastModified: now,
        changeFrequency: "daily",
        priority: p.isFeatured || p.isBestProduct || p.isBestSelling ? 0.9 : 0.8,
      }));
  } catch (err) {
    console.warn("[Sitemap Product Fetch Error, fallback to static PRODUCTS]:", err);
    productRoutes = PRODUCTS.map((p) => ({
      url: `${baseUrl}/product/${encodeURIComponent(p.slug)}`,
      lastModified: now,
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

  return [...staticRoutes, ...legalRoutes, ...productRoutes, ...blogRoutes];
}
