import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { requireAdmin } from "@/lib/auth-guard";
import { runPaymentReconciliation } from "@/lib/payments/reconcile-payments";

export const dynamic = "force-dynamic";

// In-memory overlap guard: a second concurrent run gets 409 instead of racing the first.
const g = globalThis as typeof globalThis & { __aihaatReconcileRunning?: boolean };

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    const admin = await requireAdmin();
    if (admin instanceof NextResponse) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }
  if (g.__aihaatReconcileRunning) {
    return NextResponse.json({ success: false, error: "Reconciliation already running" }, { status: 409 });
  }
  g.__aihaatReconcileRunning = true;
  try {
    const summary = await runPaymentReconciliation();
    return NextResponse.json({ success: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } finally {
    g.__aihaatReconcileRunning = false;
  }
}
