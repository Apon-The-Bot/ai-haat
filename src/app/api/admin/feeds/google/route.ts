import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { buildGoogleMerchantFeed } from "@/lib/seo/google-feed";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Feed status for the admin card. Uses the cache when fresh. */
export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const feed = await buildGoogleMerchantFeed();
  return NextResponse.json(
    {
      success: true,
      url: `${SITE_URL}/feed/google.xml`,
      previewUrl: `${SITE_URL}/feed/google.xml`,
      activeItems: feed.itemCount,
      activeProducts: feed.productCount,
      excludedProducts: feed.excludedCount,
      skippedInvalid: feed.skippedInvalidCount,
      draftOrHidden: feed.draftCount,
      lastGeneratedAt: feed.lastGeneratedAt,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
