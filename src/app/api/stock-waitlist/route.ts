import { NextRequest, NextResponse } from "next/server";
import { subscribeToStockWaitlist } from "@/lib/commerce/stock-waitlist";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getOrCreateVapidKeys } from "@/lib/notifications/web-push";
import { getTelegramBotUsername } from "@/lib/notifications/waitlist-telegram";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [{ publicKey }, telegramBotUsername] = await Promise.all([
      getOrCreateVapidKeys(),
      getTelegramBotUsername(),
    ]);
    return NextResponse.json({ ok: true, vapidPublicKey: publicKey, telegramBotUsername });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, phone, telegramUsername, pushSubscription, productId, variationId } = body;

    if (!productId) {
      return NextResponse.json(
        { success: false, error: "প্রোডাক্ট আইডি আবশ্যক" },
        { status: 400 }
      );
    }

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json(
        { success: false, error: "অনুগ্রহ করে একটি সঠিক ইমেইল অ্যাড্রেস লিখুন" },
        { status: 400 }
      );
    }

    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id || null;

    const result = await subscribeToStockWaitlist({
      email,
      phone: phone || null,
      telegramUsername: telegramUsername || null,
      pushSubscription: pushSubscription || null,
      productId,
      variationId: variationId || null,
      userId,
    });

    return NextResponse.json({
      success: true,
      message: `ধন্যবাদ! ${result.productName} স্টক আসার সাথে সাথে আপনার নির্বাচিত মাধ্যমে (Email, Push, WhatsApp ও Telegram) নোটিফিকেশন পাঠানো হবে।`,
      data: result,
    });
  } catch (error: unknown) {
    console.error("[StockWaitlist POST Error]:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "সাবস্ক্রিপশন ব্যর্থ হয়েছে।" },
      { status: 500 }
    );
  }
}
