import { NextRequest, NextResponse } from "next/server";
import { buildMetaCatalogFeed } from "@/lib/seo/meta-feed";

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

export async function GET(req: NextRequest) {
  try {
    const feed = await buildMetaCatalogFeed();
    const headers = buildHeaders(feed.etag, feed.lastModifiedHeader);
    const ifNoneMatch = req.headers.get("if-none-match");

    if (ifNoneMatch && ifNoneMatch.split(",").map((s) => s.trim()).includes(feed.etag)) {
      return new NextResponse(null, { status: 304, headers });
    }

    return new NextResponse(feed.xml, { status: 200, headers });
  } catch (err) {
    console.error("[Meta Feed GET Error]:", err);
    return NextResponse.json(
      { success: false, error: "Failed to build Meta catalog feed" },
      { status: 500 }
    );
  }
}

export async function HEAD(req: NextRequest) {
  try {
    const feed = await buildMetaCatalogFeed();
    const headers = buildHeaders(feed.etag, feed.lastModifiedHeader);
    const ifNoneMatch = req.headers.get("if-none-match");

    if (ifNoneMatch && ifNoneMatch.split(",").map((s) => s.trim()).includes(feed.etag)) {
      return new NextResponse(null, { status: 304, headers });
    }

    return new NextResponse(null, { status: 200, headers });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
