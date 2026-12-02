import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

/** Admin dismiss: only active or reminded drafts can be dismissed. Recovered rows are never changed. */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const { id } = await ctx.params;
  if (!/^[a-z0-9]{10,40}$/i.test(id)) {
    return NextResponse.json({ success: false, error: "Invalid id" }, { status: 400 });
  }
  const body = (await req.json().catch(() => null)) as { action?: string } | null;
  if (body?.action !== "dismiss") {
    return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400 });
  }

  const result = await prisma.abandonedCheckout.updateMany({
    where: { id, status: { in: ["active", "reminded"] } },
    data: { status: "expired" },
  });
  if (result.count === 0) {
    return NextResponse.json({ success: false, error: "Not found or not dismissible" }, { status: 404 });
  }
  return NextResponse.json({ success: true, dismissed: result.count }, { headers: { "Cache-Control": "no-store" } });
}
