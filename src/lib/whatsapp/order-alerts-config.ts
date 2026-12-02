import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";
import { recipientAddress } from "@/lib/whatsapp/recipient";

export const WHATSAPP_ORDER_ALERTS_SETTING_KEY = "whatsapp_order_alerts_config";

export interface WhatsAppAlertRecipient {
  id: string;
  label: string;
  phoneOrJid: string;
  address: string;
  enabled: boolean;
}

export interface WhatsAppOrderAlertConfig {
  isEnabled: boolean;
  accountId: string | null;
  notifyOnNewOrder: boolean;
  notifyOnPaymentVerified: boolean;
  notifyOnStockAlert: boolean;
  sendImmediately: boolean;
  recipients: WhatsAppAlertRecipient[];
}

const DEFAULT_CONFIG: WhatsAppOrderAlertConfig = {
  isEnabled: false,
  accountId: null,
  notifyOnNewOrder: true,
  notifyOnPaymentVerified: true,
  notifyOnStockAlert: false,
  sendImmediately: true,
  recipients: [],
};

export function normalizeAlertRecipients(raw: unknown): WhatsAppAlertRecipient[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: WhatsAppAlertRecipient[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const rawAddr = String(rec.phoneOrJid ?? rec.address ?? "").trim();
    if (!rawAddr) continue;
    const address = recipientAddress(rawAddr);
    if (seen.has(address)) continue;
    seen.add(address);
    const fallbackLabel = `Admin Alert ${out.length + 1}`;
    const label = String(rec.label || fallbackLabel).trim().slice(0, 80) || fallbackLabel;
    const id = typeof rec.id === "string" && rec.id.trim() ? rec.id.trim().slice(0, 64) : `wa-rec-${out.length + 1}`;
    out.push({ id, label, phoneOrJid: rawAddr.slice(0, 160), address, enabled: rec.enabled !== false });
  }
  return out;
}

export async function getWhatsAppOrderAlertConfig(): Promise<WhatsAppOrderAlertConfig> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: WHATSAPP_ORDER_ALERTS_SETTING_KEY } });
    if (!row?.value) return { ...DEFAULT_CONFIG, recipients: [] };
    const parsed = JSON.parse(row.value) as Partial<WhatsAppOrderAlertConfig>;
    let recipients: WhatsAppAlertRecipient[] = [];
    try {
      recipients = normalizeAlertRecipients(parsed.recipients);
    } catch {
      recipients = [];
    }
    return {
      isEnabled: Boolean(parsed.isEnabled),
      accountId: typeof parsed.accountId === "string" && parsed.accountId.trim() ? parsed.accountId.trim() : null,
      notifyOnNewOrder: parsed.notifyOnNewOrder !== false,
      notifyOnPaymentVerified: parsed.notifyOnPaymentVerified !== false,
      notifyOnStockAlert: Boolean(parsed.notifyOnStockAlert),
      sendImmediately: parsed.sendImmediately !== false,
      recipients,
    };
  } catch {
    return { ...DEFAULT_CONFIG, recipients: [] };
  }
}

export async function saveWhatsAppOrderAlertConfig(
  input: Partial<WhatsAppOrderAlertConfig>
): Promise<WhatsAppOrderAlertConfig> {
  const current = await getWhatsAppOrderAlertConfig();
  const next: WhatsAppOrderAlertConfig = {
    isEnabled: input.isEnabled !== undefined ? Boolean(input.isEnabled) : current.isEnabled,
    accountId: input.accountId !== undefined ? (input.accountId ? String(input.accountId).trim() : null) : current.accountId,
    notifyOnNewOrder: input.notifyOnNewOrder !== undefined ? Boolean(input.notifyOnNewOrder) : current.notifyOnNewOrder,
    notifyOnPaymentVerified:
      input.notifyOnPaymentVerified !== undefined ? Boolean(input.notifyOnPaymentVerified) : current.notifyOnPaymentVerified,
    notifyOnStockAlert: input.notifyOnStockAlert !== undefined ? Boolean(input.notifyOnStockAlert) : current.notifyOnStockAlert,
    sendImmediately: input.sendImmediately !== undefined ? Boolean(input.sendImmediately) : current.sendImmediately,
    recipients: input.recipients !== undefined ? normalizeAlertRecipients(input.recipients) : current.recipients,
  };
  if (next.recipients.length > 25) throw new Error("At most 25 WhatsApp alert recipients are allowed.");
  await prisma.siteSetting.upsert({
    where: { key: WHATSAPP_ORDER_ALERTS_SETTING_KEY },
    create: { key: WHATSAPP_ORDER_ALERTS_SETTING_KEY, value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });
  return next;
}

export function formatWhatsAppOrderAlert(params: {
  kind: "NEW_ORDER" | "PAYMENT_VERIFIED";
  orderNumber: string;
  customerName?: string | null;
  customerPhone?: string | null;
  customerEmail?: string | null;
  items?: Array<{ productName: string; variationName?: string | null; priceBDT?: number; quantity?: number }>;
  totalBDT: number;
  paymentMethod?: string | null;
  senderNumber?: string | null;
  trxId?: string | null;
  notes?: string | null;
}): string {
  const header =
    params.kind === "PAYMENT_VERIFIED"
      ? "✅ *অর্ডার পেমেন্ট কনফার্ম হয়েছে! (Payment Verified)*"
      : "🚀 *নতুন অর্ডার এসেছে! (New Order Placed)*";

  const itemLines =
    params.items && params.items.length > 0
      ? params.items
          .map((it) => {
            const qty = Number(it.quantity) || 1;
            const linePrice = it.priceBDT != null ? ` = *৳${Number(it.priceBDT) * qty}*` : "";
            const variant = it.variationName ? ` (${it.variationName})` : "";
            return `• ${it.productName}${variant} × ${qty}${linePrice}`;
          })
          .join("\n")
      : "• অর্ডার আইটেম অ্যাডমিন প্যানেলে দেখুন";

  const timeStr = new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" });
  const orderUrl = `${SITE_URL}/admin/orders?query=${encodeURIComponent(params.orderNumber)}`;

  return [
    header,
    "━━━━━━━━━━━━━━━━━━",
    `🆔 *Order ID:* \`${params.orderNumber}\``,
    params.customerName ? `👤 *ক্রেতা:* ${params.customerName}` : null,
    params.customerPhone ? `📞 *মোবাইল:* \`${params.customerPhone}\`` : null,
    params.customerEmail ? `📧 *ইমেইল:* ${params.customerEmail}` : null,
    "",
    "📦 *প্রোডাক্টসমূহ:*",
    itemLines,
    "",
    `💰 *মোট মূল্য:* *৳${params.totalBDT}*`,
    params.paymentMethod ? `💳 *পেমেন্ট:* ${params.paymentMethod.toUpperCase()}` : null,
    params.senderNumber ? `📱 *প্রেরক নাম্বার:* \`${params.senderNumber}\`` : null,
    params.trxId ? `🔑 *TrxID:* \`${params.trxId}\`` : null,
    params.notes ? `📝 *নোট:* ${params.notes}` : null,
    `⏰ *সময়:* ${timeStr}`,
    "━━━━━━━━━━━━━━━━━━",
    `🔗 অর্ডার দেখুন: ${orderUrl}`,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");
}
