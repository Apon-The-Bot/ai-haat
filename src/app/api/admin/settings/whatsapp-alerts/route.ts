import { NextRequest, NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { isSameOriginMutation } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAdminAudit } from "@/lib/audit-logger";
import {
  getWhatsAppOrderAlertConfig,
  saveWhatsAppOrderAlertConfig,
} from "@/lib/whatsapp/order-alerts";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;

  try {
    const [config, accounts] = await Promise.all([
      getWhatsAppOrderAlertConfig(),
      prisma.whatsappAccount.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          label: true,
          state: true,
          leaseEnds: true,
          keys: { where: { recordId: "creds" }, select: { recordId: true } },
        },
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        config,
        accounts: accounts.map((a) => ({
          id: a.id,
          label: a.label,
          state: a.state,
          paired: a.keys.length > 0,
        })),
        envStatus: {
          whatsappEnabled: process.env.WHATSAPP_ENABLED === "true",
          sendingEnabled: process.env.WHATSAPP_SENDING_ENABLED === "true",
        },
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error("[WhatsApp Order Alerts GET Error]:", error);
    return NextResponse.json({ success: false, error: "Failed to load WhatsApp alert settings" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ success: false, error: "Invalid origin" }, { status: 403 });
  }
  if (!checkRateLimit(`wa-alerts-settings:${auth.user.id}`, 30, 60000).allowed) {
    return NextResponse.json({ success: false, error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const saved = await saveWhatsAppOrderAlertConfig({
      isEnabled: body.isEnabled,
      accountId: body.accountId,
      notifyOnNewOrder: body.notifyOnNewOrder,
      notifyOnPaymentVerified: body.notifyOnPaymentVerified,
      notifyOnStockAlert: body.notifyOnStockAlert,
      sendImmediately: body.sendImmediately,
      recipients: body.recipients,
    });

    await logAdminAudit({
      actorId: auth.user.id,
      action: "WHATSAPP_ORDER_ALERTS_UPDATE",
      targetType: "SITE_SETTING",
      targetId: "whatsapp_order_alerts_config",
      details: JSON.stringify({
        isEnabled: saved.isEnabled,
        accountId: saved.accountId,
        recipientCount: saved.recipients.length,
      }),
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "WhatsApp order alert settings saved successfully.",
      config: saved,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to save WhatsApp alert settings";
    const status = msg.includes("Invalid WhatsApp recipient") || msg.includes("At most") ? 400 : 500;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
