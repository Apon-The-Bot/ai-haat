import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getOrCreateVapidKeys, type WebPushSubscriptionInput } from "@/lib/notifications/web-push";
import { getTelegramBotUsername } from "@/lib/notifications/waitlist-telegram";
import { savePushSubscriptionRecord } from "@/lib/commerce/waitlist-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [{ publicKey }, telegramBotUsername] = await Promise.all([
      getOrCreateVapidKeys(),
      getTelegramBotUsername(),
    ]);
    return NextResponse.json({ ok: true, publicKey, telegramBotUsername });
  } catch {
    return NextResponse.json({ ok: false, error: "Push config unavailable" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      subscription?: WebPushSubscriptionInput;
      waitlistId?: string;
    };
    const sub = body?.subscription;
    if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
      return NextResponse.json({ ok: false, error: "Invalid push subscription payload" }, { status: 400 });
    }
    const url = new URL(sub.endpoint);
    if (url.protocol !== "https:") {
      return NextResponse.json({ ok: false, error: "Push endpoint must be HTTPS" }, { status: 400 });
    }

    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id || null;

    const hash = await savePushSubscriptionRecord({
      subscription: sub,
      userId,
      waitlistId: body.waitlistId || null,
    });
    return NextResponse.json({ ok: true, hash });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to save push subscription" }, { status: 500 });
  }
}
