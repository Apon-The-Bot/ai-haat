import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";
import { buildGoogleMerchantFeed } from "@/lib/seo/google-feed";

export const dynamic = "force-dynamic";

/** Clears both catalog caches and rebuilds the Google feed now. */
export async function POST() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  invalidateMetaCatalogCache();
  const feed = await buildGoogleMerchantFeed({ forceRefresh: true });
  return NextResponse.json(
    { success: true, activeItems: feed.itemCount, lastGeneratedAt: feed.lastGeneratedAt },
    { headers: { "Cache-Control": "no-store" } }
  );
}
