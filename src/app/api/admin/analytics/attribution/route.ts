import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { aggregateAttribution, parsePeriod, periodStart } from "@/lib/analytics/attribution-report-core";

export const dynamic = "force-dynamic";

/** Order counts and revenue grouped by source and campaign, computed in the database. */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const period = parsePeriod(req.nextUrl.searchParams.get("period"));
  const since = periodStart(period);
  const groups = await prisma.order.groupBy({
    by: ["utmSource", "utmCampaign", "paymentStatus"],
    where: {
      ...(since ? { createdAt: { gte: since } } : {}),
      orderNumber: { not: { startsWith: "TEST-" } },
    },
    _count: { _all: true },
    _sum: { totalBDT: true },
  });

  const rows = groups.map((g) => ({
    utmSource: g.utmSource,
    utmCampaign: g.utmCampaign,
    paymentStatus: g.paymentStatus,
    count: g._count._all,
    revenue: g._sum.totalBDT ?? 0,
  }));
  const report = aggregateAttribution(rows);
  return NextResponse.json(
    { success: true, period, ...report },
    { headers: { "Cache-Control": "no-store" } }
  );
}
