import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { requireAdmin } from "@/lib/auth-guard";
import { runAbandonedCheckoutRecovery } from "@/lib/growth/abandoned-checkout-job";

export const dynamic = "force-dynamic";

// In-memory overlap guard. A second concurrent call returns 409 instead of running twice.
const g = globalThis as typeof globalThis & { __aihaatAbandonedRunning?: boolean };

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    const admin = await requireAdmin();
    if (admin instanceof NextResponse) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  if (g.__aihaatAbandonedRunning) {
    return NextResponse.json({ success: false, error: "A recovery run is already in progress" }, { status: 409 });
  }
  g.__aihaatAbandonedRunning = true;
  try {
    const summary = await runAbandonedCheckoutRecovery();
    return NextResponse.json({ success: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } finally {
    g.__aihaatAbandonedRunning = false;
  }
}
