import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { isSameOriginMutation } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAdminAudit } from "@/lib/audit-logger";
import { getTrustpilotSettings, saveTrustpilotSettings } from "@/lib/commerce/trustpilot";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;

  try {
    const settings = await getTrustpilotSettings();
    return NextResponse.json(
      { success: true, settings },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("[Trustpilot Settings GET Error]:", error);
    return NextResponse.json({ success: false, error: "Failed to load Trustpilot settings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ success: false, error: "Invalid origin" }, { status: 403 });
  }
  if (!checkRateLimit(`trustpilot-settings:${auth.user.id}`, 30, 60000).allowed) {
    return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const saved = await saveTrustpilotSettings(body);

    await logAdminAudit({
      actorId: auth.user.id,
      action: "TRUSTPILOT_SETTINGS_UPDATE",
      targetType: "SITE_SETTING",
      targetId: "trustpilot_settings",
      details: JSON.stringify({ enabled: saved.enabled, mode: saved.mode, domain: saved.domain }),
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "Trustpilot settings saved successfully.",
      settings: saved,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save Trustpilot settings";
    const status = message.includes("Trustpilot") || message.includes("https://") ? 400 : 500;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
