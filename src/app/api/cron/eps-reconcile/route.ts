import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { finalizeEpsOrder } from "@/lib/payments/eps/finalize-order";
import { finalizeEpsWallet } from "@/lib/payments/eps/finalize-wallet";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const mode = process.env.EPS_MODE;
  if (mode !== "live" && mode !== "sandbox") {
    return NextResponse.json({ status: "DISABLED" });
  }

  const candidates = await prisma.epsPaymentAttempt.findMany({
    where: {
      mode,
      state: { in: ["INITIALIZING", "PENDING"] },
      purpose: { in: ["ORDER", "WALLET_TOPUP"] },
      updatedAt: { lte: new Date(Date.now() - 120_000) },
    },
    orderBy: { updatedAt: "asc" },
    take: 2,
  });
  const summary = { checked: 0, finalized: 0, errors: 0 };
  for (const attempt of candidates) {
    try {
      const claimed = await prisma.epsPaymentAttempt.updateMany({
        where: {
          merchantTransactionId: attempt.merchantTransactionId,
          state: attempt.state,
          updatedAt: attempt.updatedAt,
        },
        data: { updatedAt: new Date() },
      });
      if (!claimed.count) continue;
      summary.checked++;
      if (attempt.purpose !== "ORDER" && attempt.userId === null) continue;
      const finalized = attempt.purpose === "ORDER"
        ? await finalizeEpsOrder(attempt.merchantTransactionId, attempt.userId)
        : attempt.userId !== null && await finalizeEpsWallet(attempt.merchantTransactionId, attempt.userId);
      if (finalized) summary.finalized++;
    } catch {
      summary.errors++;
    }
  }
  return NextResponse.json(summary);
}
