import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";
import { sendEmail, isSmtpConfigured } from "@/lib/email-service";
import { normalizeBdPhone, normalizeEmail, createUnsubscribeToken } from "./abandoned-checkout-core";
import { getGrowthSettings } from "./growth-settings";
import { buildRenewalEmail, listUnsubscribeHeaders, RENEWAL_COUPON_CODE } from "./subscription-core";
import {
  dueClaimWhere,
  preClaimWhere,
  reminderKind,
  webhookEventFor,
  type SubRow,
} from "./renewal-job-core";

const BATCH_CAP = 25;
const WEBHOOK_TIMEOUT_MS = 4000;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface RenewalRunSummary {
  scanned: number;
  preClaimed: number;
  dueClaimed: number;
  expired: number;
  optedOut: number;
  emailed: number;
  webhookSent: number;
  errors: number;
}

export function renewalLeadDays(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 && n <= 30 ? Math.floor(n) : 3;
}

async function postWebhook(url: string, secret: string | null, event: string, payload: Record<string, unknown>): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (secret) headers["X-Webhook-Secret"] = secret;
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify({ event, ...payload }), signal: controller.signal });
    return res.ok;
  } catch {
    console.warn("[renewal webhook] delivery failed");
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Renewal reminders. Each reminder kind is claimed atomically before sending, so a repeated or
 * concurrent run sends at most one email per subscription per window. Never throws.
 */
export async function runRenewalReminderJob(now: Date = new Date()): Promise<RenewalRunSummary> {
  const summary: RenewalRunSummary = { scanned: 0, preClaimed: 0, dueClaimed: 0, expired: 0, optedOut: 0, emailed: 0, webhookSent: 0, errors: 0 };
  const settings = await getGrowthSettings();
  const leadDays = renewalLeadDays(String(settings.renewalLeadDays));

  try {
    const expired = await prisma.orderSubscription.updateMany({
      where: { status: "active", expiresAt: { lt: new Date(now.getTime() - DAY_MS) } },
      data: { status: "expired" },
    });
    summary.expired = expired.count;

    const candidates = await prisma.orderSubscription.findMany({
      where: {
        status: "active",
        expiresAt: { gte: new Date(now.getTime() - DAY_MS), lte: new Date(now.getTime() + leadDays * DAY_MS) },
        OR: [{ reminderPreSentAt: null }, { reminderDueSentAt: null }],
      },
      orderBy: { expiresAt: "asc" },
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
        const sub: SubRow = { ...row, customerEmail: email, customerPhone: phone };

        const optOut = email || phone
          ? await prisma.marketingOptOut.findFirst({
              where: { OR: [email ? { email } : null, phone ? { phone } : null].filter(Boolean) as object[] },
              select: { id: true },
            })
          : null;
        if (optOut) {
          summary.optedOut++;
          continue;
        }

        const kind = reminderKind(sub, now, leadDays, false);
        if (kind === "skip") continue;

        const unsubToken = createUnsubscribeToken({ email, phone, source: "renewal" });
        const emailReady = settings.renewalEmailsEnabled && smtpReady && !!email && !!unsubToken;
        if (!emailReady && !webhookReady) continue;

        const claimWhere = kind === "pre" ? preClaimWhere(row.id) : dueClaimWhere(row.id);
        const claimData = kind === "pre" ? { reminderPreSentAt: now } : { reminderDueSentAt: now };
        const claimed = await prisma.orderSubscription.updateMany({ where: claimWhere, data: claimData });
        if (claimed.count === 0) continue;
        if (kind === "pre") summary.preClaimed++;
        else summary.dueClaimed++;

        const renewUrl = `${SITE_URL}/renew/${row.renewalToken}`;
        const unsubscribeUrl = unsubToken ? `${SITE_URL}/unsubscribe/marketing?token=${unsubToken}` : "";

        if (emailReady) {
          const mail = buildRenewalEmail({
            customerName: row.customerName,
            productTitle: row.variantTitle ? `${row.productTitle} — ${row.variantTitle}` : row.productTitle,
            expiresAt: row.expiresAt,
            renewUrl,
            unsubscribeUrl,
            couponCode: RENEWAL_COUPON_CODE,
          });
          const result = await sendEmail({
            to: email!,
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            headers: listUnsubscribeHeaders(unsubscribeUrl),
          });
          if (result.success) summary.emailed++;
          else summary.errors++;
        }

        if (webhookReady) {
          const sent = await postWebhook(webhookUrl!, settings.growthWebhookSecret, webhookEventFor(kind === "pre" ? "pre" : "due"), {
            subscriptionId: row.id,
            productTitle: row.productTitle,
            variantTitle: row.variantTitle,
            expiresAt: row.expiresAt.toISOString(),
            renewUrl,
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
