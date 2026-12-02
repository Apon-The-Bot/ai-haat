import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { sendCriticalAlert, telegramAlertsConfigured } from "@/lib/monitoring/telegram-alert";

export const dynamic = "force-dynamic";

/** Sends one test alert. Uses a per-minute key so repeated clicks are still deduplicated. */
export async function POST() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  if (!telegramAlertsConfigured()) {
    return NextResponse.json({ success: false, error: "Telegram alerts are not configured" }, { status: 503 });
  }
  const minuteKey = `test_alert_${Math.floor(Date.now() / 60000)}`;
  const sent = await sendCriticalAlert(minuteKey, "Test alert from AI Haat admin", {
    requestedBy: "admin",
    note: "If you can read this, critical alerts are working.",
  });
  return NextResponse.json(
    { success: sent, sent },
    { status: sent ? 200 : 502, headers: { "Cache-Control": "no-store" } }
  );
}
