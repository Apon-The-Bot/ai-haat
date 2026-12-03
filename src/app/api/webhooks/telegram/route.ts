import { NextRequest, NextResponse } from "next/server";
import { processTelegramMessagePayload } from "@/lib/notifications/waitlist-telegram";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const configuredSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (configuredSecret) {
    const token = req.headers.get("x-telegram-bot-api-secret-token") || "";
    if (token !== configuredSecret) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
  }

  try {
    const update = (await req.json()) as {
      message?: Parameters<typeof processTelegramMessagePayload>[0];
    };
    if (update?.message) {
      await processTelegramMessagePayload(update.message);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
