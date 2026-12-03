import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { WebPushSubscriptionInput } from "@/lib/notifications/web-push";
import { normalizeTelegramUsername } from "@/lib/notifications/waitlist-telegram";
import { recipientAddress } from "@/lib/whatsapp/recipient";
import { zoneOffset } from "@/lib/whatsapp/zones";

const WAITLIST_META_PREFIX = "waitlist_meta:";
export const PUSH_SUB_PREFIX = "push_sub:";
const USER_PUSH_PREFIX = "user_push:";

export interface WaitlistChannelMeta {
  pushEndpointHash?: string | null;
  telegramUsername?: string | null;
  telegramChatId?: string | null;
}

function stableJobUuid(seed: string): string {
  const bytes = createHash("sha256").update(seed).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = bytes.toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

export function hashPushEndpoint(endpoint: string): string {
  return createHash("sha256").update(endpoint).digest("hex").slice(0, 32);
}

export async function readWaitlistChannelMeta(waitlistId: string): Promise<WaitlistChannelMeta> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: `${WAITLIST_META_PREFIX}${waitlistId}` } });
    return row?.value ? (JSON.parse(row.value) as WaitlistChannelMeta) : {};
  } catch {
    return {};
  }
}

export async function saveWaitlistChannelMeta(waitlistId: string, meta: WaitlistChannelMeta): Promise<void> {
  const cleanUser = normalizeTelegramUsername(meta.telegramUsername);
  const payload: WaitlistChannelMeta = {
    pushEndpointHash: meta.pushEndpointHash ?? undefined,
    telegramUsername: cleanUser ?? meta.telegramUsername ?? undefined,
    telegramChatId: meta.telegramChatId ?? undefined,
  };
  await prisma.siteSetting.upsert({
    where: { key: `${WAITLIST_META_PREFIX}${waitlistId}` },
    create: { key: `${WAITLIST_META_PREFIX}${waitlistId}`, value: JSON.stringify(payload) },
    update: { value: JSON.stringify(payload) },
  });
}

export async function savePushSubscriptionRecord(params: {
  subscription: WebPushSubscriptionInput;
  userId?: string | null;
  waitlistId?: string | null;
}): Promise<string> {
  const hash = hashPushEndpoint(params.subscription.endpoint);
  await prisma.siteSetting.upsert({
    where: { key: `${PUSH_SUB_PREFIX}${hash}` },
    create: { key: `${PUSH_SUB_PREFIX}${hash}`, value: JSON.stringify(params.subscription) },
    update: { value: JSON.stringify(params.subscription) },
  });

  if (params.userId) {
    await prisma.siteSetting.upsert({
      where: { key: `${USER_PUSH_PREFIX}${params.userId}` },
      create: { key: `${USER_PUSH_PREFIX}${params.userId}`, value: hash },
      update: { value: hash },
    });
  }

  if (params.waitlistId) {
    const existing = await readWaitlistChannelMeta(params.waitlistId);
    await saveWaitlistChannelMeta(params.waitlistId, { ...existing, pushEndpointHash: hash });
  }
  return hash;
}

export async function resolvePushSubForSubscriber(
  meta: WaitlistChannelMeta,
  userId?: string | null
): Promise<{ hash: string; sub: WebPushSubscriptionInput } | null> {
  let hash = meta.pushEndpointHash || null;
  if (!hash && userId) {
    const userPushRow = await prisma.siteSetting.findUnique({ where: { key: `${USER_PUSH_PREFIX}${userId}` } });
    hash = userPushRow?.value?.trim() || null;
  }
  if (!hash) return null;
  const subRow = await prisma.siteSetting.findUnique({ where: { key: `${PUSH_SUB_PREFIX}${hash}` } });
  if (!subRow?.value) return null;
  try {
    return { hash, sub: JSON.parse(subRow.value) as WebPushSubscriptionInput };
  } catch {
    return null;
  }
}

export async function resolveActiveWhatsAppAccountId(): Promise<string | null> {
  const acc = await prisma.whatsappAccount.findFirst({
    where: {
      state: { in: ["Ready", "Connected", "Connecting", "Reconnecting"] },
      keys: { some: { recordId: "creds" } },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (acc) return acc.id;
  const fallback = await prisma.whatsappAccount.findFirst({
    where: { keys: { some: { recordId: "creds" } } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  return fallback?.id ?? null;
}

export async function queueCustomerWhatsAppRestockAlert(params: {
  accountId: string;
  phone: string;
  waitlistId: string;
  productName: string;
  variationName?: string;
  priceBDT: number;
  productUrl: string;
}): Promise<boolean> {
  let address: string;
  try {
    address = recipientAddress(params.phone);
  } catch {
    return false;
  }

  const contact = await prisma.whatsappContact.upsert({
    where: { accountId_address: { accountId: params.accountId, address } },
    create: {
      accountId: params.accountId,
      address,
      label: `Waitlist: ${params.phone}`.slice(0, 120),
      consent: true,
      actor: "stock-waitlist",
    },
    update: { consent: true, actor: "stock-waitlist" },
    select: { id: true },
  });

  const now = new Date();
  const anchorDay = new Date(now.getTime() + zoneOffset("Asia/Dhaka")).getUTCDate();
  const body = [
    `🔔 *স্টক ফিরে এসেছে! — AI Haat*`,
    `━━━━━━━━━━━━━━━━━━`,
    `📦 *প্রোডাক্ট:* ${params.productName}${params.variationName ? ` (${params.variationName})` : ""}`,
    `💰 *দাম:* ৳${Math.round(params.priceBDT)} BDT`,
    `🚀 *অর্ডার লিংক:* ${params.productUrl}`,
    `⚡ স্টক শেষ হওয়ার আগেই দ্রুত অর্ডার সম্পন্ন করুন!`,
  ].join("\n");

  const hourBucket = now.toISOString().slice(0, 13);
  const jobId = stableJobUuid(`wl_${params.waitlistId}_${hourBucket}_${address}`);

  await prisma.whatsappJob.upsert({
    where: { id: jobId },
    create: {
      id: jobId,
      contact: { connect: { id: contact.id } },
      body,
      due: now,
      recurrence: "none",
      timezone: "Asia/Dhaka",
      weekdays: 0,
      intervalDays: 1,
      anchorDay,
    },
    update: {},
  });
  return true;
}
