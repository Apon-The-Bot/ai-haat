import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { logAdminAudit } from "@/lib/audit-logger";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  try {
    const body = (await req.json()) as {
      action: "ACTIVATE" | "DEACTIVATE" | "DELETE";
      ids?: string[];
    };
    const ids = Array.isArray(body.ids)
      ? Array.from(new Set(body.ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)))
      : [];

    if (ids.length === 0 || ids.length > 200) {
      return NextResponse.json({ success: false, error: "Select between 1 and 200 categories." }, { status: 400 });
    }

    let affectedCount = 0;
    if (body.action === "ACTIVATE" || body.action === "DEACTIVATE") {
      const isActive = body.action === "ACTIVATE";
      const res = await prisma.$transaction((tx) =>
        tx.category.updateMany({ where: { id: { in: ids } }, data: { isActive } })
      );
      affectedCount = res.count;
    } else if (body.action === "DELETE") {
      const res = await prisma.$transaction((tx) =>
        tx.category.deleteMany({ where: { id: { in: ids } } })
      );
      affectedCount = res.count;
    } else {
      return NextResponse.json({ success: false, error: "Unsupported category bulk action." }, { status: 400 });
    }

    await logAdminAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: `CATEGORY_BULK_${body.action}`,
      targetType: "CATEGORY",
      targetId: `BULK (${affectedCount})`,
      details: { action: body.action, affectedCount, ids },
    });

    return NextResponse.json({ success: true, affectedCount });
  } catch (err) {
    console.error("[Categories Bulk Error]:", err);
    return NextResponse.json({ success: false, error: "Failed to run bulk category action." }, { status: 500 });
  }
}
