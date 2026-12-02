import { prisma } from "@/lib/prisma";
import { finalizeEpsOrder } from "./eps/finalize-order";

const BATCH_CAP = 10;
const MIN_AGE_MS = 3 * 60 * 1000;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface ReconcileSummary {
  scanned: number;
  confirmed: number;
  stillPending: number;
  alreadyPaid: number;
  errors: number;
}

/**
 * Reconciles EPS payment attempts that are still open. Each attempt goes through the same
 * idempotent finalizer used by the redirect and webhook paths, which verifies with EPS
 * server-to-server and claims PENDING -> VERIFIED atomically. Never throws.
 */
export async function runPaymentReconciliation(now: Date = new Date()): Promise<ReconcileSummary> {
  const summary: ReconcileSummary = { scanned: 0, confirmed: 0, stillPending: 0, alreadyPaid: 0, errors: 0 };
  try {
    const attempts = await prisma.epsPaymentAttempt.findMany({
      where: {
        purpose: "ORDER",
        state: { in: ["INITIALIZING", "PENDING"] },
        createdAt: { gte: new Date(now.getTime() - MAX_AGE_MS), lte: new Date(now.getTime() - MIN_AGE_MS) },
      },
      orderBy: { createdAt: "asc" },
      take: BATCH_CAP,
    });
    summary.scanned = attempts.length;

    for (const attempt of attempts) {
      try {
        const order = await prisma.order.findFirst({
          where: { orderNumber: attempt.reference },
          select: { paymentStatus: true },
        });
        if (order?.paymentStatus === "VERIFIED") {
          summary.alreadyPaid++;
          continue;
        }
        const finalized = await finalizeEpsOrder(attempt.merchantTransactionId, attempt.userId);
        if (finalized) summary.confirmed++;
        else summary.stillPending++;
      } catch {
        summary.errors++;
      }
    }
  } catch {
    summary.errors++;
  }
  return summary;
}

/** Admin on-demand check for one order. Uses the same idempotent finalizer. */
export async function verifyOrderPaymentNow(orderRef: string): Promise<{
  found: boolean;
  paymentStatus: string | null;
  confirmed: boolean;
  message: string;
}> {
  const order = await prisma.order.findFirst({
    where: { OR: [{ id: orderRef }, { orderNumber: orderRef }] },
    select: { id: true, orderNumber: true, paymentStatus: true },
  });
  if (!order) return { found: false, paymentStatus: null, confirmed: false, message: "Order not found" };
  if (order.paymentStatus === "VERIFIED") {
    return { found: true, paymentStatus: "VERIFIED", confirmed: false, message: "Already paid" };
  }
  const attempts = await prisma.epsPaymentAttempt.findMany({
    where: { reference: order.orderNumber, purpose: "ORDER", state: { in: ["INITIALIZING", "PENDING"] } },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  if (attempts.length === 0) {
    return {
      found: true,
      paymentStatus: order.paymentStatus,
      confirmed: false,
      message: "No open EPS attempt for this order. Check the gateway dashboard before confirming manually.",
    };
  }
  let confirmed = false;
  for (const attempt of attempts) {
    if (await finalizeEpsOrder(attempt.merchantTransactionId, attempt.userId)) {
      confirmed = true;
      break;
    }
  }
  const latest = await prisma.order.findUnique({ where: { id: order.id }, select: { paymentStatus: true } });
  return {
    found: true,
    paymentStatus: latest?.paymentStatus ?? order.paymentStatus,
    confirmed,
    message: confirmed ? "Payment confirmed by EPS" : "EPS has not reported this payment as paid yet",
  };
}
