import { randomUUID } from "node:crypto";
import { createSubscriptionsForDeliveredOrder } from "@/lib/growth/subscriptions";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { tryAutoFulfillOrder } from "@/lib/commerce/inventory";
import { sendCriticalAlert } from "@/lib/monitoring/telegram-alert";
import {
  decideWebhookAction,
  deliveryAlertKey,
  isLockStale,
  payloadHash,
  redactSecrets,
} from "./payment-confirmation-core";

export type WebhookDecision = "process" | "duplicate";

/**
 * Logs an inbound webhook. Returns "duplicate" when this exact event was already processed,
 * so the caller returns 200 without re-running side effects. Never throws on conflicts.
 */
export async function recordWebhookEvent(input: {
  provider: string;
  externalEventId: string;
  orderId?: string | null;
  rawBody: string;
  parsed?: unknown;
}): Promise<{ decision: WebhookDecision; eventId: string | null }> {
  const hash = payloadHash(input.rawBody);
  try {
    const created = await prisma.paymentWebhookEvent.create({
      data: {
        provider: input.provider,
        externalEventId: input.externalEventId,
        orderId: input.orderId ?? null,
        status: "received",
        payloadHash: hash,
        rawPayload: redactSecrets(input.parsed ?? null) as Prisma.InputJsonValue,
      },
      select: { id: true },
    });
    return { decision: "process", eventId: created.id };
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const existing = await prisma.paymentWebhookEvent.findUnique({
      where: { provider_externalEventId: { provider: input.provider, externalEventId: input.externalEventId } },
      select: { id: true, status: true },
    });
    return { decision: decideWebhookAction(existing), eventId: existing?.id ?? null };
  }
}

export async function markWebhookEvent(eventId: string | null, status: "processed" | "ignored" | "failed", errorMessage?: string) {
  if (!eventId) return;
  await prisma.paymentWebhookEvent.update({
    where: { id: eventId },
    data: { status, errorMessage: errorMessage ? errorMessage.slice(0, 500) : null, processedAt: new Date() },
  }).catch(() => {});
}

/**
 * Atomic delivery lock. Succeeds for exactly one caller per order (or after a stale lock expires).
 * Only VERIFIED orders can be delivered.
 */
export async function acquireDeliveryLock(orderId: string, now = new Date()): Promise<string | null> {
  const token = randomUUID();
  const staleBefore = new Date(now.getTime() - 10 * 60 * 1000);
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      paymentStatus: "VERIFIED",
      OR: [{ deliveryLockToken: null }, { deliveryAttemptedAt: { lt: staleBefore } }],
    },
    data: { deliveryLockToken: token, deliveryAttemptedAt: now },
  });
  return result.count === 1 ? token : null;
}

async function releaseDeliveryLock(orderId: string, token: string, errorMessage: string | null) {
  await prisma.order.updateMany({
    where: { id: orderId, deliveryLockToken: token },
    data: { deliveryLockToken: null, deliveryLastError: errorMessage ? errorMessage.slice(0, 500) : null },
  });
}

/**
 * Runs automated fulfillment under the delivery lock. Payment status is never changed here.
 * On failure the error is stored on the order and an admin alert fires (deduplicated per order).
 */
export async function runLockedFulfillment(orderRef: string): Promise<{
  ran: boolean;
  success: boolean;
  result: Awaited<ReturnType<typeof tryAutoFulfillOrder>> | null;
}> {
  const order = await prisma.order.findFirst({
    where: { OR: [{ id: orderRef }, { orderNumber: orderRef }] },
    select: { id: true },
  });
  if (!order) return { ran: false, success: false, result: null };
  const orderId = order.id;
  const token = await acquireDeliveryLock(orderId);
  if (!token) return { ran: false, success: false, result: null };

  let errorMessage: string | null = null;
  let success = false;
  let result: Awaited<ReturnType<typeof tryAutoFulfillOrder>> | null = null;
  try {
    result = await tryAutoFulfillOrder(orderId, { exactId: true });
    success = !!result.success;
    if (!success) errorMessage = `Auto-fulfillment incomplete (delivered ${result.deliveredItemsCount}/${result.totalItems})`;
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Unknown fulfillment error";
  }

  await releaseDeliveryLock(orderId, token, errorMessage);
  if (success) await createSubscriptionsForDeliveredOrder(orderId);
  if (errorMessage) {
    void sendCriticalAlert(deliveryAlertKey(orderId), "Paid order needs manual delivery", {
      orderId,
      reason: errorMessage,
      action: "Retry from admin or deliver manually. Payment stays VERIFIED.",
    });
  }
  return { ran: true, success, result };
}

export { isLockStale };
