import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";
import { sendEmail, isSmtpConfigured } from "@/lib/email-service";
import { normalizeBdPhone, normalizeEmail, createUnsubscribeToken, type CartSnapshotItem } from "./abandoned-checkout-core";
import { decideEligibility, claimWhere, parseDelayMins, type DraftRow } from "./abandoned-checkout-job-core";
import { markAbandonedCheckoutsRecovered } from "./abandoned-checkout";
import { buildAbandonedCheckoutEmail } from "./abandoned-checkout-email";
import { getGrowthSettings } from "./growth-settings";

const BATCH_CAP = 25;
const RECOVERY_WINDOW_MS = 48 * 60 * 60 * 1000;
const WEBHOOK_TIMEOUT_MS = 4000;

export interface RecoveryRunSummary {
  scanned: number;
  expired: number;
  optedOut: number;
  autoRecovered: number;
  claimed: number;
  emailed: number;
  webhookSent: number;
  skipped: number;
  errors: number;
}

function snapshotLines(raw: unknown): CartSnapshotItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is CartSnapshotItem => !!r && typeof (r as CartSnapshotItem).productId === "string");
}

async function titlesFor(lines: CartSnapshotItem[]): Promise<Map<string, string>> {
  const ids = Array.from(new Set(lines.map((l) => l.productId)));
  if (ids.length === 0) return new Map();
  const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return new Map(products.map((p) => [p.id, p.name]));
}

async function postWebhook(url: string, secret: string | null, payload: Record<string, unknown>): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (secret) headers["X-Webhook-Secret"] = secret;
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload), signal: controller.signal });
    return res.ok;
  } catch {
    console.warn("[growth webhook] delivery failed");
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Idempotent recovery run. Each draft is claimed atomically before any send, so repeated or
 * concurrent runs send at most one reminder per draft. Never throws.
 */
export async function runAbandonedCheckoutRecovery(now: Date = new Date()): Promise<RecoveryRunSummary> {
  const summary: RecoveryRunSummary = {
    scanned: 0, expired: 0, optedOut: 0, autoRecovered: 0, claimed: 0, emailed: 0, webhookSent: 0, skipped: 0, errors: 0,
  };
  const settings = await getGrowthSettings();
  const delayMins = parseDelayMins(String(settings.abandonedDelayMins));

  try {
    const expiredResult = await prisma.abandonedCheckout.updateMany({
      where: { status: "active", expiresAt: { lt: now } },
      data: { status: "expired" },
    });
    summary.expired = expiredResult.count;

    const cutoff = new Date(now.getTime() - delayMins * 60_000);
    const candidates = await prisma.abandonedCheckout.findMany({
      where: {
        status: "active",
        convertedOrderId: null,
        reminderCount: 0,
        remindedAt: null,
        updatedAt: { lte: cutoff },
        expiresAt: { gt: now },
        OR: [{ customerEmail: { not: null } }, { customerPhone: { not: null } }],
      },
      orderBy: { updatedAt: "asc" },
      take: BATCH_CAP,
    });
    summary.scanned = candidates.length;

    const smtpReady = isSmtpConfigured();
    const webhookUrl = settings.growthWebhookUrl;
    const webhookReady = !!webhookUrl;

    for (const row of candidates) {
      try {
        const email = normalizeEmail(row.customerEmail ?? "");
        const phone = normalizeBdPhone(row.customerPhone ?? "");
        const draft: DraftRow = { ...row, customerEmail: email, customerPhone: phone };

        const optOut = email || phone
          ? await prisma.marketingOptOut.findFirst({
              where: { OR: [email ? { email } : null, phone ? { phone } : null].filter(Boolean) as object[] },
              select: { id: true },
            })
          : null;

        const recentOrder = email || phone
          ? await prisma.order.findFirst({
              where: {
                createdAt: { gte: new Date(now.getTime() - RECOVERY_WINDOW_MS) },
                paymentStatus: { in: ["VERIFIED", "PENDING"] },
                OR: [
                  email ? { customerEmail: email } : null,
                  phone ? { customerPhone: { in: [phone, `0${phone.slice(3)}`] } } : null,
                ].filter(Boolean) as object[],
              },
              select: { id: true },
            })
          : null;

        const decision = decideEligibility(draft, now, delayMins, { optedOut: !!optOut, hasRecentOrder: !!recentOrder });

        if (decision.action === "opt_out") {
          await prisma.abandonedCheckout.updateMany({ where: { id: row.id, status: "active" }, data: { status: "opted_out" } });
          summary.optedOut++;
          continue;
        }
        if (decision.action === "auto_recover" && recentOrder) {
          await markAbandonedCheckoutsRecovered({ orderId: recentOrder.id, recoveryToken: row.recoveryToken, email, phone });
          summary.autoRecovered++;
          continue;
        }
        if (decision.action !== "candidate") {
          summary.skipped++;
          continue;
        }

        // Claim only when a channel can really deliver, so a draft is never burned silently.
        const unsubToken = createUnsubscribeToken({ email, phone, source: "abandoned_checkout" });
        const emailReady = settings.abandonedEmailsEnabled && smtpReady && !!email && !!unsubToken;
        if (!emailReady && !webhookReady) {
          summary.skipped++;
          continue;
        }

        const claimed = await prisma.abandonedCheckout.updateMany({
          where: claimWhere(row.id),
          data: { status: "reminded", remindedAt: new Date(), reminderCount: 1 },
        });
        if (claimed.count === 0) {
          summary.skipped++;
          continue;
        }
        summary.claimed++;

        const lines = snapshotLines(row.cartSnapshot);
        const titles = await titlesFor(lines);
        const recoveryUrl = `${SITE_URL}/checkout/recover/${row.recoveryToken}`;
        const unsubscribeUrl = unsubToken ? `${SITE_URL}/unsubscribe/marketing?token=${unsubToken}` : "";

        if (emailReady) {
          const mail = buildAbandonedCheckoutEmail({
            customerName: row.customerName,
            items: lines.map((l) => ({ title: titles.get(l.productId) || "Digital product", quantity: l.quantity, unitPriceBdt: l.unitPriceBdt })),
            totalBdt: row.totalBdt,
            recoveryUrl,
            unsubscribeUrl,
            now,
          });
          const result = await sendEmail({ to: email!, subject: mail.subject, html: mail.html, text: mail.text, headers: mail.headers });
          if (result.success) summary.emailed++;
          else summary.errors++;
        }

        if (webhookReady) {
          const sent = await postWebhook(webhookUrl!, settings.growthWebhookSecret, {
            event: "checkout.abandoned",
            checkoutId: row.id,
            totalBdt: row.totalBdt,
            items: lines.map((l) => ({
              productId: l.productId,
              title: titles.get(l.productId) || null,
              quantity: l.quantity,
              unitPriceBdt: l.unitPriceBdt,
            })),
            recoveryUrl,
            occurredAt: now.toISOString(),
          });
          if (sent) summary.webhookSent++;
        }
      } catch {
        summary.errors++;
      }
    }
  } catch {
    summary.errors++;
  }
  return summary;
}
