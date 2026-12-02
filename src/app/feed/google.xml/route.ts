import { NextRequest, NextResponse } from "next/server";
import { buildGoogleMerchantFeed } from "@/lib/seo/google-feed";

export const dynamic = "force-dynamic";

function buildHeaders(etag: string, lastModified: string): Record<string, string> {
  return {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=900, stale-while-revalidate=3600",
    ETag: etag,
    "Last-Modified": lastModified,
    "X-Content-Type-Options": "nosniff",
  };
}

function isNotModified(req: NextRequest, etag: string): boolean {
  const header = req.headers.get("if-none-match");
  return !!header && header.split(",").map((s) => s.trim()).includes(etag);
}

export async function GET(req: NextRequest) {
  try {
    const feed = await buildGoogleMerchantFeed();
    const headers = buildHeaders(feed.etag, feed.lastModifiedHeader);
    if (isNotModified(req, feed.etag)) return new NextResponse(null, { status: 304, headers });
    return new NextResponse(feed.xml, { status: 200, headers });
  } catch (err) {
    console.error("[Google Feed GET Error]:", err);
    return NextResponse.json({ success: false, error: "Failed to build Google Merchant feed" }, { status: 500 });
  }
}

export async function HEAD(req: NextRequest) {
  try {
    const feed = await buildGoogleMerchantFeed();
    const headers = buildHeaders(feed.etag, feed.lastModifiedHeader);
    if (isNotModified(req, feed.etag)) return new NextResponse(null, { status: 304, headers });
    return new NextResponse(null, { status: 200, headers });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
