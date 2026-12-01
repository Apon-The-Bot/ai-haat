import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { logAdminAudit } from "@/lib/audit-logger";
import type { TicketStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  try {
    const body = (await req.json()) as {
      action: "RESOLVE" | "CLOSE" | "REOPEN";
      ids?: string[];
    };
    const ids = Array.isArray(body.ids)
      ? Array.from(new Set(body.ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)))
      : [];

    if (ids.length === 0 || ids.length > 200) {
      return NextResponse.json({ success: false, error: "Select between 1 and 200 tickets." }, { status: 400 });
    }

    const statusMap: Record<string, TicketStatus> = {
      RESOLVE: "RESOLVED",
      CLOSE: "CLOSED",
      REOPEN: "OPEN",
    };
    const nextStatus = statusMap[body.action];
    if (!nextStatus) {
      return NextResponse.json({ success: false, error: "Unsupported ticket bulk action." }, { status: 400 });
    }

    const res = await prisma.$transaction((tx) =>
      tx.supportTicket.updateMany({
        where: { id: { in: ids } },
        data: { status: nextStatus, lastActivityAt: new Date() },
      })
    );

    await logAdminAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: `TICKET_BULK_${body.action}`,
      targetType: "SUPPORT_TICKET",
      targetId: `BULK (${res.count})`,
      details: { action: body.action, status: nextStatus, affectedCount: res.count, ids },
    });

    return NextResponse.json({ success: true, affectedCount: res.count, status: nextStatus });
  } catch (err) {
    console.error("[Support Tickets Bulk Error]:", err);
    return NextResponse.json({ success: false, error: "Failed to run bulk ticket action." }, { status: 500 });
  }
}
