import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { getActiveCategories, createCategory } from "@/lib/commerce/categories";

export const dynamic = "force-dynamic";

const CATEGORIES_CACHE_TTL_MS = 60_000;
const PUBLIC_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};
let cachedCategories: { data: Awaited<ReturnType<typeof getActiveCategories>>; expiresAt: number } | null = null;

export async function GET(req: NextRequest) {
  try {
    const now = Date.now();
    if (cachedCategories && cachedCategories.expiresAt > now) {
      return NextResponse.json(
        { success: true, categories: cachedCategories.data },
        { headers: PUBLIC_CACHE_HEADERS }
      );
    }

    const categories = await getActiveCategories();
    cachedCategories = { data: categories, expiresAt: now + CATEGORIES_CACHE_TTL_MS };
    return NextResponse.json({ success: true, categories }, { headers: PUBLIC_CACHE_HEADERS });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAdminMfa();
    if (authResult instanceof NextResponse) return authResult;

    const body = await req.json();
    if (!body.name || !body.slug) {
      return NextResponse.json({ success: false, error: "Name and slug are required" }, { status: 400 });
    }

    const category = await createCategory(body, authResult.user);
    return NextResponse.json({ success: true, category });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
