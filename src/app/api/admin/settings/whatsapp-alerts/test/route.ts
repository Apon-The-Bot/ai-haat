import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireAdminMfa } from "@/lib/auth-guard";
import { isSameOriginMutation } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAdminAudit } from "@/lib/audit-logger";
import {
  formatWhatsAppOrderAlert,
  getWhatsAppOrderAlertConfig,
  normalizeAlertRecipients,
  queueAndDispatchWhatsAppAlert,
} from "@/lib/whatsapp/order-alerts";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ success: false, error: "Invalid origin" }, { status: 403 });
  }
  if (!checkRateLimit(`wa-alerts-test:${auth.user.id}`, 10, 60000).allowed) {
    return NextResponse.json({ success: false, error: "Too many test alert requests" }, { status: 429 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const saved = await getWhatsAppOrderAlertConfig();

    const targetRecipients = body.recipients
      ? normalizeAlertRecipients(body.recipients)
      : saved.recipients;
    const filtered = typeof body.recipientId === "string"
      ? targetRecipients.filter((r) => r.id === body.recipientId)
      : targetRecipients.filter((r) => r.enabled);

    if (filtered.length === 0) {
      return NextResponse.json(
        { success: false, error: "Select or enable at least one WhatsApp recipient number first." },
        { status: 400 }
      );
    }

    const testBody = formatWhatsAppOrderAlert({
      kind: "NEW_ORDER",
      orderNumber: "AH-TEST-" + randomUUID().slice(0, 6).toUpperCase(),
      customerName: auth.user.name || "Admin Test",
      customerPhone: "01700000000",
      customerEmail: auth.user.email,
      items: [{ productName: "ChatGPT Plus Subscription", variationName: "1 Month", priceBDT: 499, quantity: 1 }],
      totalBDT: 499,
      paymentMethod: "bkash",
      senderNumber: "01700000000",
      trxId: "TEST-ALERT",
      notes: "WhatsApp Admin Order Alert Test Message",
    });

    const result = await queueAndDispatchWhatsAppAlert({
      kind: "NEW_ORDER",
      eventKey: `wa_test_${randomUUID()}`,
      body: testBody,
      forceEnabled: true,
      forceAccountId: typeof body.accountId === "string" ? body.accountId : saved.accountId,
      forceRecipients: filtered.map((r) => ({ ...r, enabled: true })),
      awaitDispatch: true,
    });

    if (result.queued === 0) {
      const msg =
        result.reason === "no-account"
          ? "No paired WhatsApp account found. Connect a WhatsApp account in Admin → WhatsApp Automation first."
          : "No active recipients configured.";
      return NextResponse.json({ success: false, error: msg, result }, { status: 409 });
    }

    await logAdminAudit({
      actorId: auth.user.id,
      action: "WHATSAPP_ORDER_ALERT_TEST",
      targetType: "WHATSAPP_ACCOUNT",
      targetId: result.accountId || undefined,
      details: JSON.stringify({ queued: result.queued, dispatch: result.dispatch }),
    }).catch(() => {});

    const dispatchObj = result.dispatch as { outcome?: string; accepted?: number } | undefined;
    const outcome = dispatchObj?.outcome;
    const message =
      outcome === "processed"
        ? `Test WhatsApp alert dispatched (${dispatchObj?.accepted ?? result.queued} message(s))!`
        : outcome === "sending-disabled"
          ? `Queued ${result.queued} alert(s), but WHATSAPP_ENABLED / WHATSAPP_SENDING_ENABLED is disabled on this server.`
          : `Queued ${result.queued} test alert(s) (worker status: ${outcome || "scheduled"}).`;

    return NextResponse.json({ success: true, message, result });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to test WhatsApp order alerts" },
      { status: 500 }
    );
  }
}
