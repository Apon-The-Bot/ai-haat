import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getTelegramSettings } from "@/lib/telegram-db";
import { sendTelegramMessage } from "@/utils/telegram";

const BOT_META_KEY = "telegram_bot_meta_v1";
const UPDATES_OFFSET_KEY = "telegram_updates_offset_v1";
const USER_CHAT_PREFIX = "tg_user_chat:";
const EMAIL_CHAT_PREFIX = "tg_email_chat:";
const WAITLIST_META_PREFIX = "waitlist_meta:";

export function resolveTelegramBotToken(): string {
  const settings = getTelegramSettings();
  return (settings.botToken || process.env.TELEGRAM_BOT_TOKEN || "").trim();
}

export function normalizeTelegramUsername(input?: string | null): string | null {
  if (!input) return null;
  const cleaned = input.trim().replace(/^@+/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,64}$/.test(cleaned)) return null;
  return cleaned;
}

export function hashEmailForTelegramKey(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 32);
}

export async function getTelegramBotUsername(): Promise<string | null> {
  const token = resolveTelegramBotToken();
  if (!token) return null;

  try {
    const cached = await prisma.siteSetting.findUnique({ where: { key: BOT_META_KEY } });
    if (cached?.value) {
      const parsed = JSON.parse(cached.value) as { username?: string; fetchedAt?: number };
      if (parsed.username && parsed.fetchedAt && Date.now() - parsed.fetchedAt < 6 * 3600 * 1000) {
        return parsed.username;
      }
    }

    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; result?: { username?: string } };
    const username = data.ok && data.result?.username ? data.result.username : null;
    if (username) {
      await prisma.siteSetting.upsert({
        where: { key: BOT_META_KEY },
        create: { key: BOT_META_KEY, value: JSON.stringify({ username, fetchedAt: Date.now() }) },
        update: { value: JSON.stringify({ username, fetchedAt: Date.now() }) },
      });
    }
    return username;
  } catch {
    return null;
  }
}

export async function bindTelegramChatBinding(params: {
  chatId: string;
  username?: string | null;
  waitlistId?: string | null;
}): Promise<{ boundWaitlistId?: string }> {
  const cleanChatId = String(params.chatId).trim();
  const cleanUser = normalizeTelegramUsername(params.username);

  if (cleanUser) {
    const key = `${USER_CHAT_PREFIX}${cleanUser}`;
    await prisma.siteSetting.upsert({
      where: { key },
      create: { key, value: cleanChatId },
      update: { value: cleanChatId },
    });
  }

  let boundWaitlistId: string | undefined;
  if (params.waitlistId?.trim()) {
    const wl = await prisma.stockWaitlist.findUnique({
      where: { id: params.waitlistId.trim() },
      select: { id: true, email: true },
    });
    if (wl) {
      boundWaitlistId = wl.id;
      const metaKey = `${WAITLIST_META_PREFIX}${wl.id}`;
      const existing = await prisma.siteSetting.findUnique({ where: { key: metaKey } });
      let current: Record<string, unknown> = {};
      try { current = existing?.value ? JSON.parse(existing.value) : {}; } catch {}
      current.telegramChatId = cleanChatId;
      if (cleanUser) current.telegramUsername = cleanUser;
      await prisma.siteSetting.upsert({
        where: { key: metaKey },
        create: { key: metaKey, value: JSON.stringify(current) },
        update: { value: JSON.stringify(current) },
      });

      if (wl.email) {
        const emailKey = `${EMAIL_CHAT_PREFIX}${hashEmailForTelegramKey(wl.email)}`;
        await prisma.siteSetting.upsert({
          where: { key: emailKey },
          create: { key: emailKey, value: cleanChatId },
          update: { value: cleanChatId },
        });
      }
    }
  }

  return { boundWaitlistId };
}

export async function processTelegramMessagePayload(msg?: {
  text?: string;
  chat?: { id?: number | string };
  from?: { id?: number | string; username?: string; first_name?: string };
}) {
  if (!msg?.chat?.id) return false;
  const chatId = String(msg.chat.id);
  const text = (msg.text || "").trim();
  const username = msg.from?.username || null;
  const match = /^\/start(?:\s+wl_([a-z0-9]+))?/i.exec(text);
  const waitlistId = match?.[1] || null;

  const { boundWaitlistId } = await bindTelegramChatBinding({
    chatId,
    username,
    waitlistId,
  });

  if (text.startsWith("/start")) {
    const reply = boundWaitlistId
      ? "✅ <b>রিস্টক এলার্ট যুক্ত হয়েছে!</b>\nএই প্রোডাক্টটি স্টকে আসামাত্রই আমরা আপনাকে এই Telegram বটে সরাসরি মেসেজ পাঠিয়ে জানিয়ে দেব।"
      : "✅ <b>AI Haat Telegram Bot সক্রিয় হয়েছে!</b>\nওয়েবসাইটের Stock Alert ফর্মে আপনার Telegram ইউজারনেম দিয়ে রাখলে প্রোডাক্ট রিস্টক হওয়ার সাথে সাথেই এখানে নোটিফিকেশন পাবেন।";
    await sendTelegramMessage(reply, { chatId }).catch(() => {});
  }
  return true;
}

export async function syncTelegramStartUpdatesFallback(): Promise<void> {
  const token = resolveTelegramBotToken();
  if (!token) return;
  try {
    const infoRes = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!infoRes.ok) return;
    const info = (await infoRes.json()) as { ok?: boolean; result?: { url?: string } };
    if (info.result?.url) return; // Webhook active; avoid polling conflicts

    const offsetRow = await prisma.siteSetting.findUnique({ where: { key: UPDATES_OFFSET_KEY } });
    const prevOffset = Number.parseInt(offsetRow?.value || "0", 10) || 0;

    const updRes = await fetch(
      `https://api.telegram.org/bot${token}/getUpdates?offset=${prevOffset}&limit=50&timeout=0`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!updRes.ok) return;
    const updJson = (await updRes.json()) as {
      ok?: boolean;
      result?: Array<{ update_id: number; message?: Parameters<typeof processTelegramMessagePayload>[0] }>;
    };
    const updates = Array.isArray(updJson.result) ? updJson.result : [];
    if (updates.length === 0) return;

    let maxId = prevOffset;
    for (const u of updates) {
      if (u.message) await processTelegramMessagePayload(u.message);
      if (u.update_id >= maxId) maxId = u.update_id + 1;
    }

    await prisma.siteSetting.upsert({
      where: { key: UPDATES_OFFSET_KEY },
      create: { key: UPDATES_OFFSET_KEY, value: String(maxId) },
      update: { value: String(maxId) },
    });
  } catch {
    // Non-fatal fallback polling error
  }
}

export async function resolveCustomerTelegramChatId(params: {
  directChatId?: string | null;
  username?: string | null;
  email?: string | null;
}): Promise<string | null> {
  if (params.directChatId?.trim()) return params.directChatId.trim();
  const cleanUser = normalizeTelegramUsername(params.username);
  if (cleanUser) {
    const row = await prisma.siteSetting.findUnique({ where: { key: `${USER_CHAT_PREFIX}${cleanUser}` } });
    if (row?.value?.trim()) return row.value.trim();
  }
  if (params.email?.trim()) {
    const row = await prisma.siteSetting.findUnique({
      where: { key: `${EMAIL_CHAT_PREFIX}${hashEmailForTelegramKey(params.email)}` },
    });
    if (row?.value?.trim()) return row.value.trim();
  }
  return null;
}
