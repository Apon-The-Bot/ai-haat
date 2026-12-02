import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { zoneOffset } from "@/lib/whatsapp/zones";
import {
  formatWhatsAppOrderAlert,
  getWhatsAppOrderAlertConfig,
  normalizeAlertRecipients,
  saveWhatsAppOrderAlertConfig,
  WHATSAPP_ORDER_ALERTS_SETTING_KEY,
  type WhatsAppAlertRecipient,
  type WhatsAppOrderAlertConfig,
} from "./order-alerts-config";

export {
  formatWhatsAppOrderAlert,
  getWhatsAppOrderAlertConfig,
  normalizeAlertRecipients,
  saveWhatsAppOrderAlertConfig,
  WHATSAPP_ORDER_ALERTS_SETTING_KEY,
  type WhatsAppAlertRecipient,
  type WhatsAppOrderAlertConfig,
};

export const ADMIN_ORDER_ALERT_ACTOR = "admin-order-alerts";
export type WhatsAppAlertKind = "NEW_ORDER" | "PAYMENT_VERIFIED" | "STOCK_ALERT";

function stableJobUuid(seed: string): string {
  const bytes = createHash("sha256").update(seed).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

async function resolveAlertAccountId(preferredAccountId?: string | null): Promise<string | null> {
  if (preferredAccountId) {
    const chosen = await prisma.whatsappAccount.findUnique({ where: { id: preferredAccountId }, select: { id: true } });
    if (chosen) return chosen.id;
  }
  const active = await prisma.whatsappAccount.findFirst({
    where: {
      state: { in: ["Ready", "Connected", "Connecting", "Reconnecting"] },
      keys: { some: { recordId: "creds" } },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (active) return active.id;
  const paired = await prisma.whatsappAccount.findFirst({
    where: { keys: { some: { recordId: "creds" } } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return paired?.id ?? null;
}

async function runImmediateDispatch(maxBatch: number) {
  if (process.env.WHATSAPP_ENABLED !== "true" || process.env.WHATSAPP_SENDING_ENABLED !== "true") {
    return { outcome: "sending-disabled" };
  }
  const { runDueBatch } = await import("./cron");
  return runDueBatch({ maxBatch });
}

export async function queueAndDispatchWhatsAppAlert(params: {
  kind: WhatsAppAlertKind;
  eventKey: string;
  body: string;
  forceEnabled?: boolean;
  forceAccountId?: string | null;
  forceRecipients?: WhatsAppAlertRecipient[];
  awaitDispatch?: boolean;
}): Promise<{ queued: number; accountId: string | null; dispatch?: unknown; reason?: string }> {
  const config = await getWhatsAppOrderAlertConfig();
  if (!params.forceEnabled) {
    if (!config.isEnabled) return { queued: 0, accountId: null, reason: "disabled" };
    if (params.kind === "NEW_ORDER" && !config.notifyOnNewOrder) return { queued: 0, accountId: null, reason: "event-disabled" };
    if (params.kind === "PAYMENT_VERIFIED" && !config.notifyOnPaymentVerified) return { queued: 0, accountId: null, reason: "event-disabled" };
    if (params.kind === "STOCK_ALERT" && !config.notifyOnStockAlert) return { queued: 0, accountId: null, reason: "event-disabled" };
  }

  const recipients = (params.forceRecipients ?? config.recipients).filter((r) => r.enabled);
  if (recipients.length === 0) return { queued: 0, accountId: null, reason: "no-recipients" };

  const accountId = await resolveAlertAccountId(params.forceAccountId ?? config.accountId);
  if (!accountId) return { queued: 0, accountId: null, reason: "no-account" };

  const now = new Date();
  const anchorDay = new Date(now.getTime() + zoneOffset("Asia/Dhaka")).getUTCDate();
  const trimmedBody = params.body.trim().slice(0, 4096);

  for (const recipient of recipients) {
    const contact = await prisma.whatsappContact.upsert({
      where: { accountId_address: { accountId, address: recipient.address } },
      create: { accountId, address: recipient.address, label: recipient.label.slice(0, 120), consent: true, actor: ADMIN_ORDER_ALERT_ACTOR },
      update: { label: recipient.label.slice(0, 120), consent: true, actor: ADMIN_ORDER_ALERT_ACTOR },
      select: { id: true },
    });
    const jobId = stableJobUuid(`${params.eventKey}:${accountId}:${recipient.address}`);
    await prisma.whatsappJob.upsert({
      where: { id: jobId },
      create: {
        id: jobId,
        contact: { connect: { id: contact.id } },
        body: trimmedBody,
        due: now,
        recurrence: "none",
        timezone: "Asia/Dhaka",
        weekdays: 0,
        intervalDays: 1,
        anchorDay,
      },
      update: {},
    });
  }

  if (params.awaitDispatch) {
    const dispatch = await runImmediateDispatch(Math.max(3, Math.min(10, recipients.length))).catch((e) => ({
      outcome: "error",
      error: e instanceof Error ? e.message : "Dispatch failed",
    }));
    return { queued: recipients.length, accountId, dispatch };
  }

  if (config.sendImmediately && process.env.WHATSAPP_ENABLED === "true" && process.env.WHATSAPP_SENDING_ENABLED === "true") {
    const batchSize = Math.max(3, Math.min(10, recipients.length));
    const trigger = () => runImmediateDispatch(batchSize).catch((err) => console.warn("[WhatsApp Order Alert Dispatch]:", err));
    try {
      const nextServer = await import("next/server");
      if (typeof (nextServer as { after?: unknown }).after === "function") {
        (nextServer as { after: (cb: () => Promise<unknown>) => void }).after(trigger);
      } else {
        void trigger();
      }
    } catch {
      void trigger();
    }
  }

  return { queued: recipients.length, accountId };
}

export async function sendNewOrderWhatsAppAlert(order: {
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
}) {
  const body = formatWhatsAppOrderAlert({ kind: "NEW_ORDER", ...order });
  return queueAndDispatchWhatsAppAlert({ kind: "NEW_ORDER", eventKey: `wa_new_order_${order.orderNumber}`, body });
}

export async function sendPaymentVerifiedWhatsAppAlert(order: {
  eventKey?: string;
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
}) {
  const body = formatWhatsAppOrderAlert({ kind: "PAYMENT_VERIFIED", ...order });
  return queueAndDispatchWhatsAppAlert({
    kind: "PAYMENT_VERIFIED",
    eventKey: order.eventKey || `wa_payment_verified_${order.orderNumber}`,
    body,
  });
}

export async function notifyPaymentVerifiedWhatsAppByOrderId(orderId: string, trxId?: string | null) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { select: { productName: true, variationName: true, quantity: true, priceBDT: true } } },
  });
  if (!order) return { queued: 0, accountId: null, reason: "order-not-found" };
  return sendPaymentVerifiedWhatsAppAlert({
    eventKey: `payment_verified_${order.id}`,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail,
    items: order.items,
    totalBDT: Number(order.totalBDT),
    paymentMethod: order.paymentMethod || "GATEWAY",
    trxId: trxId ?? order.trxId,
  });
}

export async function sendStockWhatsAppAlert(params: {
  eventKey: string;
  title: string;
  productName: string;
  variationName?: string | null;
  details: string;
}) {
  const body = [
    `🚨 *${params.title}*`,
    "━━━━━━━━━━━━━━━━━━",
    `📦 *প্রোডাক্ট:* ${params.productName}${params.variationName ? ` (${params.variationName})` : ""}`,
    `📝 *বিবরণ:* ${params.details}`,
    `⏰ *সময়:* ${new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" })}`,
  ].join("\n");
  return queueAndDispatchWhatsAppAlert({ kind: "STOCK_ALERT", eventKey: params.eventKey, body });
}
