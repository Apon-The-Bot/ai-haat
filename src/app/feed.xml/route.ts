import { NextResponse } from "next/server";
import { resolveBlogIsoTimestamp } from "@/lib/blog/posts";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { SITE_URL, resolveAbsoluteAssetUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const { products, blogs } = await loadSeoCatalogSnapshot();
  const nowRfc = new Date().toUTCString();

  const blogItems = blogs.map((b) => {
    const link = `${SITE_URL}/blog/${encodeURIComponent(b.slug)}`;
    const pubDate = new Date(resolveBlogIsoTimestamp(b.updatedAt || b.createdAt, b.date)).toUTCString();
    return [
      "    <item>",
      `      <title>${escapeXml(b.title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${escapeXml(pubDate)}</pubDate>`,
      `      <category>${escapeXml(b.category)}</category>`,
      `      <description>${escapeXml(b.excerpt)}</description>`,
      "    </item>",
    ].join("\n");
  });

  const productItems = products.slice(0, 40).map((p) => {
    const link = `${SITE_URL}/product/${encodeURIComponent(p.slug)}`;
    const desc = `${p.shortDesc} (From ৳${p.minPriceBDT} BDT — ${p.inStock === false ? "Out of stock" : "In stock"})`;
    return [
      "    <item>",
      `      <title>${escapeXml(p.name)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
      `      <pubDate>${escapeXml(nowRfc)}</pubDate>`,
      `      <category>${escapeXml(p.category)}</category>`,
      `      <description>${escapeXml(desc)}</description>`,
      `      <enclosure url="${escapeXml(resolveAbsoluteAssetUrl(p.image))}" type="image/webp" />`,
      "    </item>",
    ].join("\n");
  });

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>AI Haat — AI Tools, Software &amp; Digital Guides</title>",
    `    <link>${escapeXml(SITE_URL)}</link>`,
    `    <atom:link href="${escapeXml(`${SITE_URL}/feed.xml`)}" rel="self" type="application/rss+xml" />`,
    "    <description>Latest AI guides, software subscriptions, and digital products from AI Haat Bangladesh.</description>",
    "    <language>bn-BD</language>",
    `    <lastBuildDate>${escapeXml(nowRfc)}</lastBuildDate>`,
    ...blogItems,
    ...productItems,
    "  </channel>",
    "</rss>",
  ].join("\n");

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
