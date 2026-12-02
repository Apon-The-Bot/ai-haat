import { requireAuth } from "@/lib/auth-guard";
import { NextRequest, NextResponse } from "next/server";
import { trackServerPurchase } from "@/lib/analytics/server";
import { prisma } from "@/lib/prisma";
import { updateOrderStatus } from "@/lib/orders-db";
import {
  getLocalUserByEmail,
  debitLocalWalletBalance,
  recordLocalTransaction,
} from "@/lib/wallet-db";
import { sendTelegramMessage } from "@/utils/telegram";
import { sendPaymentVerifiedWhatsAppAlert } from "@/lib/whatsapp/order-alerts";
import { runLockedFulfillment } from "@/lib/payments/payment-confirmation";
import { isSameOriginMutation } from "@/lib/security/csrf";
import { getClientIp, checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { checkFeatureEntitlement } from "@/lib/user-control/user-control-service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: "Cross-site request forgery blocked" }, { status: 403 });
  }

  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  // Server-Enforced Feature Entitlement & Account Restriction Check
  const entitlement = await checkFeatureEntitlement(user.id, "WALLET_PAYMENT", {
    action: "PURCHASE",
  });
  if (!entitlement.allowed) {
    return NextResponse.json(
      { error: entitlement.reason || "Wallet payments are currently restricted for your account." },
      { status: 403 }
    );
  }

  const clientIp = getClientIp(req);
  const limiter = checkRateLimit(`wallet_purchase:${user.id || clientIp}`, 10, 5 * 60 * 1000);
  if (!limiter.allowed) {
    return rateLimitResponse(limiter.retryAfterMs, "Too many wallet purchase requests. Please wait.");
  }

  try {
    const body = await req.json();
    const { orderId } = body;
    const customerEmail = user.email.toLowerCase().trim();

    if (!orderId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    const cleanOrderId = String(orderId).trim();

    // All financial checks and mutations must happen inside a single atomic transaction
    let remainingBalance = 0;
    let requiredAmount = 0;
    let paidOrderSnapshot: {
      id: string;
      orderNumber: string;
      customerName: string;
      customerPhone: string;
      notes: string | null;
      items: Array<{ productName: string; variationName: string; quantity: number; priceBDT: number }>;
    } | null = null;

    try {
      const txResult = await prisma.$transaction(async (tx) => {
        // 1. Load order INSIDE transaction for atomic consistency
        const orderRecord = await tx.order.findFirst({
          where: {
            OR: [
              { orderNumber: cleanOrderId },
              { id: cleanOrderId },
            ],
          },
          include: {
            items: {
              select: { productName: true, variationName: true, quantity: true, priceBDT: true },
            },
          },
        });

        if (!orderRecord) {
          throw new Error("Order not found.");
        }

        if (orderRecord.userId !== user.id) {
          throw new Error("Unauthorized access to order.");
        }

        if (orderRecord.paymentStatus !== "PENDING" || orderRecord.deliveryStatus === "CANCELLED") {
          throw new Error("This order cannot be paid.");
        }

        requiredAmount = Number(orderRecord.totalBDT);
        if (isNaN(requiredAmount) || requiredAmount <= 0) {
          throw new Error("Invalid order amount.");
        }

        // Idempotency: check if a wallet purchase transaction already exists for this order
        const existingWalletTx = await tx.walletTransaction.findFirst({
          where: {
            trxId: `WAL-${cleanOrderId}`,
            status: "APPROVED",
          },
        });
        if (existingWalletTx) {
          throw new Error("Order is already paid and verified.");
        }

        // V6 FIX: Atomic conditional wallet debit — prevents negative balance under concurrency
        const walletDebit = await tx.user.updateMany({
          where: {
            id: user.id,
            walletBalanceBDT: { gte: requiredAmount },
          },
          data: {
            walletBalanceBDT: { decrement: requiredAmount },
          },
        });

        if (walletDebit.count === 0) {
          // Either user not found or insufficient balance
          const currentUser = await tx.user.findUnique({ where: { id: user.id } });
          throw new Error(
            `ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান ব্যালেন্স: ৳${currentUser?.walletBalanceBDT || 0}, প্রয়োজনীয়: ৳${requiredAmount}).`
          );
        }

        // Read updated balance
        const updatedUser = await tx.user.findUnique({ where: { id: user.id } });
        remainingBalance = Number(updatedUser?.walletBalanceBDT || 0);

        // Record wallet transaction
        await tx.walletTransaction.create({
          data: {
            userId: user.id,
            amountBDT: requiredAmount,
            type: "PURCHASE",
            method: "wallet",
            trxId: `WAL-${cleanOrderId}`,
            status: "APPROVED",
            note: `Payment for order #${cleanOrderId}`,
          },
        });

        // Atomic order status update — only if still PENDING
        const orderUpdate = await tx.order.updateMany({
          where: {
            id: orderRecord.id,
            paymentStatus: "PENDING", // Atomic guard
            deliveryStatus: { not: "CANCELLED" },
          },
          data: {
            paymentStatus: "VERIFIED",
            paymentVerifiedAt: new Date(),
            deliveryStatus: "PROCESSING",
            trxId: `WAL-${cleanOrderId}`,
          },
        });

        if (orderUpdate.count === 0) {
          // Order was already updated by another concurrent request
          throw new Error("Order payment state conflict. Please try again.");
        }

        // Create customer notification
        await tx.notification.create({
          data: {
            userId: user.id,
            title: "অর্ডার পেমেন্ট সফল!",
            message: `অর্ডার #${cleanOrderId} এর জন্য ওয়ালেট থেকে ৳${requiredAmount} পরিশোধ করা হয়েছে।`,
            type: "WALLET",
            link: "/dashboard/orders",
          },
        });

        // Timeline event
        await tx.orderTimelineEvent.create({
          data: {
            orderId: orderRecord.id,
            status: "PAYMENT_VERIFIED",
            actor: "CUSTOMER",
            note: `Wallet payment of ৳${requiredAmount} verified. TrxID: WAL-${cleanOrderId}`,
          },
        });

        return { requiredAmount, orderRecord };
      });

      paidOrderSnapshot = txResult.orderRecord;
      // 2b. Attempt Instant Auto-Fulfillment (OUTSIDE transaction — non-critical)
      await trackServerPurchase(cleanOrderId);
      await runLockedFulfillment(cleanOrderId);

      // Process Affiliate Commission if applicable (non-blocking)
      try {
        const { processPaidOrderCommission } = await import("@/lib/commerce/affiliates");
        await processPaidOrderCommission(cleanOrderId);
      } catch (affErr) {
        console.warn("[Affiliate Commission Process Warning]:", affErr);
      }

      // Award Loyalty Coins if user is registered (non-blocking)
      try {
        const { awardCoinsForOrder } = await import("@/lib/loyalty/coins");
        await awardCoinsForOrder(txResult.orderRecord.id);
      } catch (coinErr) {
        console.warn("[Loyalty Coins Warning]:", coinErr);
      }

    } catch (txError: any) {
      return NextResponse.json(
        { error: txError?.message || "Failed to process wallet payment." },
        { status: 400 }
      );
    }

    // 3. Sync to Local Fallback Storage
    try {
      debitLocalWalletBalance(customerEmail, requiredAmount);
      recordLocalTransaction({
        userId: user.id,
        userEmail: customerEmail,
        userName: user.name || customerEmail.split("@")[0],
        amountBDT: requiredAmount,
        type: "PURCHASE",
        method: "wallet",
        trxId: `WAL-${cleanOrderId}`,
        status: "APPROVED",
        note: `Payment for order #${cleanOrderId}`,
      });
      updateOrderStatus(cleanOrderId, {
        paymentStatus: "Completed",
        deliveryStatus: "Processing",
        trxId: `WAL-${cleanOrderId}`,
      });
    } catch (localErr) {
      console.warn("[Local Fallback Sync Warning]:", localErr);
    }

    // 4. Dispatch Telegram Notification
    try {
      await sendTelegramMessage(`
⚡ <b>ওয়ালেট দিয়ে অর্ডার পেমেন্ট সম্পন্ন! (Paid via Wallet)</b>
━━━━━━━━━━━━━━━━━━━━
🆔 <b>Order ID:</b> <code>${cleanOrderId}</code>
👤 <b>ক্রেতার ইমেইল:</b> ${customerEmail}
💰 <b>পরিশোধিত মূল্য:</b> <b>৳${requiredAmount}</b>
💳 <b>মেথড:</b> WALLET BALANCE
🔑 <b>TrxID:</b> <code>WAL-${cleanOrderId}</code>
💵 <b>অবশিষ্ট ওয়ালেট ব্যালেন্স:</b> ৳${remainingBalance}
⏰ <b>সময়:</b> ${new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" })}
━━━━━━━━━━━━━━━━━━━━
<i>অর্ডারটি ভেরিফাইড এবং প্রসেসিং হচ্ছে।</i>
      `);
    } catch (tErr) {
      console.warn("[Telegram Dispatch Warning]:", tErr);
    }

    try {
      if (paidOrderSnapshot) {
        await sendPaymentVerifiedWhatsAppAlert({
          eventKey: `payment_verified_${paidOrderSnapshot.id}`,
          orderNumber: paidOrderSnapshot.orderNumber,
          customerName: paidOrderSnapshot.customerName,
          customerPhone: paidOrderSnapshot.customerPhone,
          customerEmail,
          items: paidOrderSnapshot.items,
          totalBDT: requiredAmount,
          paymentMethod: "WALLET BALANCE",
          trxId: `WAL-${cleanOrderId}`,
          notes: paidOrderSnapshot.notes,
        });
      }
    } catch (waErr) {
      console.warn("[WhatsApp Order Alert Warning]:", waErr);
    }

    return NextResponse.json({
      success: true,
      message: "Payment completed successfully using wallet balance.",
      remainingBalance,
      transactionId: `WAL-${cleanOrderId}`,
    });
  } catch (error: any) {
    console.error("[Wallet Purchase Error]:", error);
    return NextResponse.json({ success: false, error: error?.message }, { status: 500 });
  }
}
