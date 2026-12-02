import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { SITE_URL } from "@/lib/seo";
import { cleanText } from "@/lib/growth/abandoned-checkout-core";

export const dynamic = "force-dynamic";

const STATUSES = ["all", "active", "reminded", "recovered", "expired", "opted_out"] as const;
const PAGE_SIZE_MAX = 50;

export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const sp = req.nextUrl.searchParams;
  const statusParam = (sp.get("status") || "all") as (typeof STATUSES)[number];
  const status = (STATUSES as readonly string[]).includes(statusParam) ? statusParam : "all";
  const search = cleanText(sp.get("search"), 80);
  const page = Math.max(1, Math.floor(Number(sp.get("page")) || 1));
  const pageSize = Math.min(PAGE_SIZE_MAX, Math.max(5, Math.floor(Number(sp.get("pageSize")) || 20)));

  const where = {
    ...(status !== "all" ? { status } : {}),
    ...(search
      ? {
          OR: [
            { customerName: { contains: search } },
            { customerEmail: { contains: search.toLowerCase() } },
            { customerPhone: { contains: search.replace(/[\s-]/g, "") } },
          ],
        }
      : {}),
  };

  const [rows, total, groups, recoveredAgg] = await Promise.all([
    prisma.abandonedCheckout.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.abandonedCheckout.count({ where }),
    prisma.abandonedCheckout.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.abandonedCheckout.aggregate({ where: { status: "recovered" }, _sum: { totalBdt: true } }),
  ]);

  const counts: Record<string, number> = {};
  for (const g of groups) counts[g.status] = g._count._all;
  const totalAbandoned = Object.values(counts).reduce((a, b) => a + b, 0);
  const recoveredCount = counts.recovered ?? 0;

  const summary = {
    totalAbandoned,
    activeCount: counts.active ?? 0,
    remindedCount: counts.reminded ?? 0,
    recoveredCount,
    expiredCount: counts.expired ?? 0,
    optedOutCount: counts.opted_out ?? 0,
    recoveryRatePercent: totalAbandoned > 0 ? Math.round((recoveredCount / totalAbandoned) * 1000) / 10 : 0,
    recoveredRevenueBdt: Math.round((recoveredAgg._sum.totalBdt ?? 0) * 100) / 100,
  };

  const items = rows.map((r) => {
    const lines = Array.isArray(r.cartSnapshot) ? (r.cartSnapshot as Array<{ productId?: string; quantity?: number }>) : [];
    return {
      id: r.id,
      status: r.status,
      customerName: r.customerName,
      customerEmail: r.customerEmail,
      customerPhone: r.customerPhone,
      totalBdt: r.totalBdt,
      itemCount: lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0),
      lineCount: lines.length,
      convertedOrderId: r.convertedOrderId,
      reminderCount: r.reminderCount,
      remindedAt: r.remindedAt,
      recoveredAt: r.recoveredAt,
      expiresAt: r.expiresAt,
      updatedAt: r.updatedAt,
      createdAt: r.createdAt,
      recoveryUrl: `${SITE_URL}/checkout/recover/${r.recoveryToken}`,
    };
  });

  return NextResponse.json(
    { success: true, summary, items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
