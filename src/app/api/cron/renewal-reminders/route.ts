import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { requireAdmin } from "@/lib/auth-guard";
import { runRenewalReminderJob } from "@/lib/growth/renewal-reminder-job";

export const dynamic = "force-dynamic";

// In-memory overlap guard: a second concurrent run gets 409.
const g = globalThis as typeof globalThis & { __aihaatRenewalRunning?: boolean };

export async function POST(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    const admin = await requireAdmin();
    if (admin instanceof NextResponse) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }
  if (g.__aihaatRenewalRunning) {
    return NextResponse.json({ success: false, error: "Renewal run already in progress" }, { status: 409 });
  }
  g.__aihaatRenewalRunning = true;
  try {
    const summary = await runRenewalReminderJob();
    return NextResponse.json({ success: true, ...summary }, { headers: { "Cache-Control": "no-store" } });
  } finally {
    g.__aihaatRenewalRunning = false;
  }
}
