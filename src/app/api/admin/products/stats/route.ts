import { NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { countLiveOutOfStock } from "@/lib/commerce/stock-counts";

export const dynamic = "force-dynamic";

// Whole-catalogue counts computed in the database, so the dashboard is not
// limited to whatever rows the product list happens to fetch.
export async function GET() {
  try {
    const authResult = await requireAdminMfa();
    if (authResult instanceof NextResponse) return authResult;

    const [byStatus, outOfStock] = await Promise.all([
      prisma.product.groupBy({ by: ["status"], _count: { _all: true } }),
      countLiveOutOfStock(),
    ]);

    const counts: Record<string, number> = { DRAFT: 0, ACTIVE: 0, INACTIVE: 0, ARCHIVED: 0 };
    let total = 0;
    for (const row of byStatus) {
      counts[row.status] = row._count._all;
      total += row._count._all;
    }

    return NextResponse.json(
      { success: true, stats: { total, active: counts.ACTIVE, drafts: counts.DRAFT, inactive: counts.INACTIVE, archived: counts.ARCHIVED, outOfStock } },
      { headers: { "Cache-Control": "private, max-age=30" } }
    );
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
