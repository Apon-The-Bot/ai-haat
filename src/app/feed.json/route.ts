import { NextResponse } from "next/server";
import { resolveBlogIsoTimestamp } from "@/lib/blog/posts";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { SITE_URL, resolveAbsoluteAssetUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const { products, blogs } = await loadSeoCatalogSnapshot();

  const items = [
    ...blogs.map((b) => {
      const url = `${SITE_URL}/blog/${encodeURIComponent(b.slug)}`;
      return {
        id: url,
        url,
        title: b.title,
        summary: b.excerpt,
        image: resolveAbsoluteAssetUrl(b.image),
        date_published: resolveBlogIsoTimestamp(b.createdAt, b.date),
        date_modified: resolveBlogIsoTimestamp(b.updatedAt || b.createdAt, b.date),
        tags: [b.category, "Blog"],
      };
    }),
    ...products.slice(0, 40).map((p) => {
      const url = `${SITE_URL}/product/${encodeURIComponent(p.slug)}`;
      return {
        id: url,
        url,
        title: p.name,
        summary: `${p.shortDesc} (From ৳${p.minPriceBDT} BDT)`,
        image: resolveAbsoluteAssetUrl(p.image),
        tags: [p.category, "Product"],
        _product: {
          priceBDT: p.minPriceBDT,
          maxPriceBDT: p.maxPriceBDT,
          currency: "BDT",
          inStock: p.inStock !== false,
        },
      };
    }),
  ];

  return NextResponse.json(
    {
      version: "https://jsonfeed.org/version/1.1",
      title: "AI Haat — AI Tools, Software & Digital Guides",
      home_page_url: SITE_URL,
      feed_url: `${SITE_URL}/feed.json`,
      description:
        "Latest AI tool guides, software licenses, and digital subscriptions in Bangladesh (BDT).",
      language: "bn-BD",
      icon: `${SITE_URL}/images/logo.png`,
      favicon: `${SITE_URL}/images/logo.png`,
      items,
    },
    {
      status: 200,
      headers: {
        "Content-Type": "application/feed+json; charset=utf-8",
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    }
  );
}
