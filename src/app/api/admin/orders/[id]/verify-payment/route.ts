import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { verifyOrderPaymentNow } from "@/lib/payments/reconcile-payments";

export const dynamic = "force-dynamic";

/** Admin on-demand gateway check for one pending order. Idempotent. */
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const { id } = await ctx.params;
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(id)) {
    return NextResponse.json({ success: false, error: "Invalid order id" }, { status: 400 });
  }
  try {
    const result = await verifyOrderPaymentNow(id);
    return NextResponse.json({ success: result.found, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Verification failed. Try again." }, { status: 500 });
  }
}
