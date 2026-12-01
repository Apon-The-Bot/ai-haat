import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { logAdminAudit } from "@/lib/audit-logger";
import { sanitizeCsvValue } from "@/lib/analytics/business-intelligence";
import type { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

interface CouponBulkBody {
  action: "ACTIVATE" | "DEACTIVATE" | "EXTEND_EXPIRY" | "DELETE" | "EXPORT_CSV";
  ids?: string[];
  selectAllMatching?: boolean;
  filters?: { q?: string; status?: "ALL" | "ACTIVE" | "INACTIVE" | "EXPIRED" };
  payload?: { validUntil?: string };
}

function buildWhere(body: CouponBulkBody): Prisma.CouponWhereInput | null {
  if (body.selectAllMatching) {
    const q = body.filters?.q?.trim();
    const status = body.filters?.status;
    const now = new Date();
    const where: Prisma.CouponWhereInput = {};
    if (q) where.code = { contains: q };
    if (status === "ACTIVE") {
      where.isActive = true;
      where.validUntil = { gte: now };
    } else if (status === "INACTIVE") {
      where.isActive = false;
    } else if (status === "EXPIRED") {
      where.validUntil = { lt: now };
    }
    return where;
  }

  const ids = Array.isArray(body.ids)
    ? Array.from(new Set(body.ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)))
    : [];
  if (ids.length === 0 || ids.length > 500) return null;
  return { id: { in: ids } };
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  try {
    const body = (await req.json()) as CouponBulkBody;
    const where = buildWhere(body);
    if (!where) {
      return NextResponse.json(
        { success: false, error: "Select between 1 and 500 coupons or use selectAllMatching." },
        { status: 400 }
      );
    }

    if (body.action === "EXPORT_CSV") {
      const rows = await prisma.coupon.findMany({ where, orderBy: { createdAt: "desc" } });
      const header = ["Code", "Type", "Value", "AppliesTo", "MinOrderBDT", "UsedCount", "UsageLimit", "ValidUntil", "IsActive"].join(",");
      const csvRows = rows.map((c) =>
        [
          sanitizeCsvValue(c.code),
          sanitizeCsvValue(c.discountType),
          sanitizeCsvValue(c.discountValue),
          sanitizeCsvValue(c.appliesTo),
          sanitizeCsvValue(c.minOrderBDT),
          sanitizeCsvValue(c.usedCount),
          sanitizeCsvValue(c.usageLimit),
          sanitizeCsvValue(c.validUntil.toISOString().split("T")[0]),
          sanitizeCsvValue(c.isActive ? "Active" : "Inactive"),
        ].join(",")
      );
      return new NextResponse([header, ...csvRows].join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="AI_Haat_Coupons_${new Date().toISOString().split("T")[0]}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    let affectedCount = 0;

    if (body.action === "ACTIVATE" || body.action === "DEACTIVATE") {
      const isActive = body.action === "ACTIVATE";
      const res = await prisma.$transaction((tx) => tx.coupon.updateMany({ where, data: { isActive } }));
      affectedCount = res.count;
    } else if (body.action === "EXTEND_EXPIRY") {
      const validUntil = body.payload?.validUntil ? new Date(body.payload.validUntil) : null;
      if (!validUntil || Number.isNaN(validUntil.getTime())) {
        return NextResponse.json({ success: false, error: "Valid expiry date is required." }, { status: 400 });
      }
      const res = await prisma.$transaction((tx) => tx.coupon.updateMany({ where, data: { validUntil } }));
      affectedCount = res.count;
    } else if (body.action === "DELETE") {
      const res = await prisma.$transaction((tx) => tx.coupon.deleteMany({ where }));
      affectedCount = res.count;
    } else {
      return NextResponse.json({ success: false, error: "Unsupported bulk action." }, { status: 400 });
    }

    await logAdminAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: `COUPON_BULK_${body.action}`,
      targetType: "COUPON",
      targetId: `BULK (${affectedCount})`,
      details: { action: body.action, affectedCount, selectAllMatching: Boolean(body.selectAllMatching) },
    });

    return NextResponse.json({ success: true, affectedCount });
  } catch (err) {
    console.error("[Coupons Bulk Error]:", err);
    return NextResponse.json({ success: false, error: "Failed to execute bulk coupon operation." }, { status: 500 });
  }
}
