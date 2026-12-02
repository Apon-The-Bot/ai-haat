import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { telegramAlertsConfigured } from "@/lib/monitoring/telegram-alert";
import { getSupplierBotStatus } from "@/lib/monitoring/supplier-probe";

export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 2000;
const mb = (bytes: number) => Math.round((bytes / 1024 / 1024) * 10) / 10;

async function dbProbe(): Promise<{ status: "up" | "down"; latencyMs: number | null }> {
  const started = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS);
      }),
    ]);
    return { status: "up", latencyMs: Date.now() - started };
  } catch {
    return { status: "down", latencyMs: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const mem = process.memoryUsage();
  const db = await dbProbe();
  const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000);

  // Paid orders still waiting for fulfilment. Counted without touching the supplier API.
  const [paidPendingDeliveryCount, pendingOver15mCount] = db.status === "up"
    ? await Promise.all([
        prisma.order.count({ where: { paymentStatus: "VERIFIED", deliveryStatus: "ORDER_PLACED" } }),
        prisma.order.count({
          where: { paymentStatus: "PENDING", createdAt: { lt: fifteenMinAgo } },
        }),
      ])
    : [null, null];

  const supplierBot = await getSupplierBotStatus().catch(() => ({ status: "down" as const, cached: false }));

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const webhookStats = db.status === "up"
    ? await Promise.all([
        prisma.paymentWebhookEvent.count({ where: { status: "failed", receivedAt: { gte: since24h } } }),
        prisma.paymentWebhookEvent.count({ where: { status: "processed", receivedAt: { gte: since24h } } }),
      ]).then(([failed, processed]) => ({ failedLast24h: failed, processedLast24h: processed }))
    : { failedLast24h: null, processedLast24h: null };

  return NextResponse.json(
    {
      nodeVersion: process.version,
      uptimeSec: Math.floor(process.uptime()),
      memory: { rssMb: mb(mem.rss), heapUsedMb: mb(mem.heapUsed), heapTotalMb: mb(mem.heapTotal) },
      db,
      webhooks: webhookStats,
      orders: { paidPendingDeliveryCount, pendingOver15mCount },
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      telegramAlertsConfigured: telegramAlertsConfigured(),
      // Supplier reachability is not probed here; no cached probe exists yet.
      supplierBot: supplierBot,
      timestamp: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
