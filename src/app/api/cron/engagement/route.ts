import { NextRequest, NextResponse } from "next/server";
import { runAbandonedCheckoutRecovery } from "@/lib/growth/abandoned-checkout-job";
import { processPostDeliveryReviewRequests } from "@/lib/commerce/reviews-retention";
import { runInventoryExpiryCheck } from "@/lib/commerce/inventory";
import { isCronAuthorized } from "@/lib/cron-auth";

export const dynamic = "force-dynamic";

async function handleEngagementCron(req: NextRequest) {
  const authorized = isCronAuthorized(req);
  if (!authorized) {
    return NextResponse.json(
      { success: false, error: "Unauthorized: Invalid or missing Bearer CRON_SECRET" },
      { status: 401 }
    );
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://aihaat.shop";
  const now = new Date();

  try {
    // 1. Abandoned checkouts. The AbandonedCheckout engine is the single source of truth for
    //    abandonment emails. The legacy abandoned-cart stage emails are disabled here so no
    //    customer receives two reminders. See src/lib/growth/abandoned-checkout-job.ts.
    const abandonedRun = await runAbandonedCheckoutRecovery(now);

    // 2. Process Post-Delivery Review Collection (24 hours after delivery)
    const reviewRequests = await processPostDeliveryReviewRequests(baseUrl, now);

    // 3. Process Customer Subscription & Warranty Expiry Notices (3-day & 1-day)
    const expiryReport = await runInventoryExpiryCheck();

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      tasks: {
        abandonedCheckouts: abandonedRun,
        legacyAbandonedCartEmails: "disabled",
        reviewRequests: {
          processed: reviewRequests.processed,
          sent: reviewRequests.sent,
          skippedSuppressed: reviewRequests.skippedSuppressed,
          skippedAlreadyReviewed: reviewRequests.skippedAlreadyReviewed,
          skippedAlreadySent: reviewRequests.skippedAlreadySent,
          errors: reviewRequests.errors,
        },
        expiryReminders: {
          customerExpiringCount: expiryReport.customerExpiringCount,
          customerNotifiedCount: expiryReport.customerNotifiedCount,
          notified3DayCount: expiryReport.notified3DayCount,
          notified1DayCount: expiryReport.notified1DayCount,
          expiredStockCount: expiryReport.expiredCount,
          expiringSoonStockCount: expiryReport.expiringSoonCount,
        },
      },
    });
  } catch (error: any) {
    console.error("[Engagement Cron Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || "Internal server error during engagement cron processing",
      },
      { status: 500 }
    );
  }
}

export const GET = handleEngagementCron;
export const POST = handleEngagementCron;
