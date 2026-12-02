import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * Admin actions on one subscription: mark renewed, cancel, or edit the expiry date.
 * Changing the expiry clears both reminder markers so the new date is reminded correctly.
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const { id } = await ctx.params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) {
    return NextResponse.json({ success: false, error: "Invalid id" }, { status: 400 });
  }
  const body = (await req.json().catch(() => null)) as { action?: string; expiresAt?: string } | null;
  if (!body) return NextResponse.json({ success: false, error: "Invalid payload" }, { status: 400 });

  if (body.action === "renewed" || body.action === "cancelled") {
    const res = await prisma.orderSubscription.updateMany({
      where: { id, status: { in: ["active", "expired"] } },
      data: { status: body.action },
    });
    if (res.count === 0) return NextResponse.json({ success: false, error: "Not found or already closed" }, { status: 404 });
    return NextResponse.json({ success: true, status: body.action });
  }

  if (body.expiresAt !== undefined) {
    const when = new Date(body.expiresAt);
    const now = Date.now();
    if (Number.isNaN(when.getTime()) || when.getTime() < now - 2 * YEAR_MS || when.getTime() > now + 3 * YEAR_MS) {
      return NextResponse.json({ success: false, error: "Expiry date is out of the allowed range" }, { status: 400 });
    }
    const res = await prisma.orderSubscription.updateMany({
      where: { id, status: { in: ["active", "expired"] } },
      data: { expiresAt: when, reminderPreSentAt: null, reminderDueSentAt: null, status: "active" },
    });
    if (res.count === 0) return NextResponse.json({ success: false, error: "Not found or already closed" }, { status: 404 });
    return NextResponse.json({ success: true, expiresAt: when.toISOString() });
  }

  return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400 });
}
