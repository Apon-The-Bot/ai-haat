import { NextResponse } from "next/server";
import { buildLlmsTxtMarkdown, loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";

export const dynamic = "force-dynamic";

export async function GET() {
  const { products, blogs } = await loadSeoCatalogSnapshot();
  const body = buildLlmsTxtMarkdown(products, blogs);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
