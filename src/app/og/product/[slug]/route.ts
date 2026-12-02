import { NextRequest, NextResponse } from "next/server";
import { getCachedCard, renderProductCardPng, setCachedCard, type OgCardInput } from "@/lib/og/og-card";
import { loadProductCardData } from "@/lib/og/product-card-data";

export const dynamic = "force-dynamic";

const CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";

// Route files may only export HTTP handlers, so the loader lives in lib/og/product-card-data.ts.
export async function GET(req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await ctx.params;
  const slug = raw.replace(/\.png$/i, "");
  try {
    const card = await loadProductCardData(slug);
    const version = card?.version ?? "missing";
    const cacheKey = `product:${slug}:${version}`;
    const etag = `"og-${version}"`;

    if (req.headers.get("if-none-match") === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag, "Cache-Control": CACHE_CONTROL } });
    }

    let png = getCachedCard(cacheKey);
    if (!png) {
      const input: OgCardInput = card?.input ?? {
        title: "AI Haat — Digital Products in Bangladesh",
        priceBDT: null,
        status: "instant",
        imageUrl: null,
      };
      png = await renderProductCardPng(input);
      setCachedCard(cacheKey, png);
    }

    return new NextResponse(new Uint8Array(png), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Content-Length": String(png.byteLength),
        "Cache-Control": CACHE_CONTROL,
        ETag: etag,
      },
    });
  } catch (err) {
    // Never return 500 to social crawlers: fall back to a plain placeholder card.
    console.error("[OG product card]", err);
    const fallback = await renderProductCardPng({ title: "AI Haat", priceBDT: null, status: "instant", imageUrl: null });
    return new NextResponse(new Uint8Array(fallback), {
      status: 200,
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
    });
  }
}
