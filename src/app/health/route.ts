import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendCriticalAlert } from "@/lib/monitoring/telegram-alert";
import { dbDownAlertKey } from "@/lib/payments/payment-confirmation-core";

export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 2000;
const startedAt = Date.now();

/** Public liveness + DB ping. Returns no secrets, stack traces or hostnames. */
export async function GET() {
  let db: "up" | "down" = "up";
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS);
      }),
    ]);
  } catch {
    db = "down";
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (db === "down") {
    void sendCriticalAlert(dbDownAlertKey, "Database unreachable (health check degraded)", {
      endpoint: "/health",
    });
  }

  const body = {
    status: db === "up" ? "ok" : "degraded",
    db,
    uptime_sec: Math.floor((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
  };
  return NextResponse.json(body, {
    status: db === "up" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
