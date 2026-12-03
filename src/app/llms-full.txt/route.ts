import { NextResponse } from "next/server";
import { buildLlmsFullTxtMarkdown, loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { readAllProductAeoMap } from "@/lib/seo/aeo-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const [{ products, blogs }, aeoMap] = await Promise.all([
    loadSeoCatalogSnapshot(),
    readAllProductAeoMap(),
  ]);
  let body = buildLlmsFullTxtMarkdown(products, blogs);

  const activeSlugs = new Set(products.map((p) => p.slug));
  const faqLines: string[] = [];
  for (const [slug, meta] of Object.entries(aeoMap)) {
    if (!activeSlugs.has(slug) || !Array.isArray(meta?.faqs) || meta.faqs.length === 0) continue;
    const prodName = products.find((p) => p.slug === slug)?.name || slug;
    faqLines.push(`### ${prodName} (${slug})`);
    for (const item of meta.faqs.slice(0, 4)) {
      if (item?.question && item?.answer) {
        faqLines.push(`- **Q: ${item.question}**\n  A: ${item.answer}`);
      }
    }
  }
  if (faqLines.length > 0) {
    body += `\n\n## Product-Specific Buyer FAQs (AEO Knowledge Base)\n\n${faqLines.join("\n")}`;
  }

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
