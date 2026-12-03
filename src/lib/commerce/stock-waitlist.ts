import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/utils/telegram";
import { logAdminAudit } from "@/lib/audit-logger";
import { dispatchWaitlistChannels } from "@/lib/commerce/waitlist-channels";
import {
  readWaitlistChannelMeta,
  savePushSubscriptionRecord,
  saveWaitlistChannelMeta,
} from "@/lib/commerce/waitlist-store";
import { getTelegramBotUsername, normalizeTelegramUsername } from "@/lib/notifications/waitlist-telegram";
import type { WebPushSubscriptionInput } from "@/lib/notifications/web-push";

const SITE_URL = process.env.NEXTAUTH_URL || "https://aihaat.shop";

export interface StockWaitlistSubscriptionInput {
  email: string;
  phone?: string | null;
  telegramUsername?: string | null;
  pushSubscription?: WebPushSubscriptionInput | null;
  productId: string;
  variationId?: string | null;
  userId?: string | null;
}

/**
 * Subscribes a user to be notified when a product or variation comes back in stock.
 */
export async function subscribeToStockWaitlist(data: StockWaitlistSubscriptionInput) {
  const normalizedEmail = data.email.trim().toLowerCase();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("সঠিক ইমেইল অ্যাড্রেস প্রদান করুন");
  }

  const product = await prisma.product.findUnique({
    where: { id: data.productId },
    select: { id: true, name: true, slug: true, inStock: true },
  });

  if (!product) {
    throw new Error("প্রোডাক্টটি খুঁজে পাওয়া যায়নি");
  }

  let variationName: string | undefined;
  if (data.variationId) {
    const variation = await prisma.variation.findUnique({
      where: { id: data.variationId },
      select: { id: true, name: true, inStock: true },
    });
    if (variation) {
      variationName = variation.name;
    }
  }

  // Clean phone number (optional)
  const phone = data.phone ? data.phone.trim().replace(/[^\d+]/g, "") : null;

  // Find existing subscription (supports null variationId cleanly)
  const existing = await prisma.stockWaitlist.findFirst({
    where: {
      email: normalizedEmail,
      productId: data.productId,
      variationId: data.variationId || null,
    },
  });

  let subscription;
  if (existing) {
    subscription = await prisma.stockWaitlist.update({
      where: { id: existing.id },
      data: {
        phone: phone || undefined,
        userId: data.userId || undefined,
        status: "PENDING",
        notifiedAt: null,
      },
    });
  } else {
    subscription = await prisma.stockWaitlist.create({
      data: {
        email: normalizedEmail,
        phone,
        productId: data.productId,
        variationId: data.variationId || null,
        userId: data.userId || null,
        status: "PENDING",
      },
    });
  }

  const tgBotUsername = await getTelegramBotUsername().catch(() => null);
  const existingMeta = await readWaitlistChannelMeta(subscription.id);
  const cleanTg = normalizeTelegramUsername(data.telegramUsername);
  if (cleanTg || existingMeta.telegramUsername) {
    await saveWaitlistChannelMeta(subscription.id, {
      ...existingMeta,
      telegramUsername: cleanTg || existingMeta.telegramUsername,
    });
  }
  if (data.pushSubscription?.endpoint && data.pushSubscription?.keys?.p256dh && data.pushSubscription?.keys?.auth) {
    await savePushSubscriptionRecord({
      subscription: data.pushSubscription,
      userId: data.userId || null,
      waitlistId: subscription.id,
    });
  }

  return {
    success: true,
    subscription,
    productName: product.name,
    variationName,
    telegramBotUsername: tgBotUsername,
  };
}

/**
 * Triggers back-in-stock notification dispatch to all pending subscribers for a product/variation.
 */
export async function notifyWaitingCustomersForProduct(
  productId: string,
  variationId?: string | null,
  actor?: { id: string; email: string }
) {
  // 1. Fetch product & variation details
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: {
      variations: true,
    },
  });

  if (!product) {
    return { success: false, count: 0, error: "Product not found" };
  }

  const selectedVariation = variationId
    ? product.variations.find((v) => v.id === variationId)
    : null;

  // 2. Find all pending subscribers
  // If variationId is specified, notify subscribers matching that variation OR matching any variation (variationId = null)
  const subscribers = await prisma.stockWaitlist.findMany({
    where: {
      productId,
      status: "PENDING",
      ...(variationId
        ? {
            OR: [
              { variationId },
              { variationId: null },
            ],
          }
        : {}),
    },
    include: {
      user: {
        select: { name: true },
      },
    },
  });

  if (subscribers.length === 0) {
    return { success: true, count: 0, message: "No pending subscribers to notify." };
  }

  const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
  const productImageUrl = product.image?.startsWith("http")
    ? product.image
    : `${SITE_URL}${product.image?.startsWith("/") ? "" : "/"}${product.image}`;

  const channelStats = await dispatchWaitlistChannels({
    product,
    selectedVariation: selectedVariation ?? null,
    subscribers,
    productUrl,
    productImageUrl,
  });

  const sentCount = channelStats.emailSent;
  const failedCount = channelStats.emailFailed;

  // 4. Mark notified subscribers as NOTIFIED
  if (channelStats.notifiedIds.length > 0) {
    await prisma.stockWaitlist.updateMany({
      where: {
        id: { in: channelStats.notifiedIds },
      },
      data: {
        status: "NOTIFIED",
        notifiedAt: new Date(),
      },
    });
  }

  // 5. Send Admin Telegram Alert
  const telegramText = `🔔 <b>স্টক এলার্ট নোটিফিকেশন পাঠানো হয়েছে</b>\n\n` +
    `📦 <b>প্রোডাক্ট:</b> ${product.name}\n` +
    (selectedVariation ? `🏷️ <b>ভ্যারিয়েন্ট:</b> ${selectedVariation.name}\n` : "") +
    `📧 <b>ইমেইল:</b> ${channelStats.emailSent} | 🔔 <b>Push:</b> ${channelStats.pushSent} | 📱 <b>WhatsApp:</b> ${channelStats.whatsappQueued} | ✈️ <b>Telegram DM:</b> ${channelStats.telegramSent}\n` +
    (failedCount > 0 ? `⚠️ <b>ইমেইল ব্যর্থ:</b> ${failedCount} জন\n` : "") +
    `🕒 <b>সময়:</b> ${new Date().toLocaleString("en-BD", { timeZone: "Asia/Dhaka" })}`;

  sendTelegramMessage(telegramText).catch(() => {});

  // 6. Log admin audit if actor provided
  if (actor) {
    await logAdminAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: "STOCK_WAITLIST_NOTIFY",
      targetType: "PRODUCT",
      targetId: productId,
      details: {
        productName: product.name,
        variationId,
        ...channelStats,
      },
    }).catch(() => {});
  }

  return {
    success: true,
    count: channelStats.notifiedIds.length,
    emailSent: channelStats.emailSent,
    pushSent: channelStats.pushSent,
    inAppSent: channelStats.inAppSent,
    whatsappQueued: channelStats.whatsappQueued,
    telegramSent: channelStats.telegramSent,
    failed: failedCount,
    message: `${channelStats.notifiedIds.length} জন গ্রাহককে (Email: ${channelStats.emailSent}, Push: ${channelStats.pushSent}, WA: ${channelStats.whatsappQueued}, TG: ${channelStats.telegramSent}) রিস্টক এলার্ট পাঠানো হয়েছে।`,
  };
}

/**
 * Returns summary metrics of waiting customers grouped by products for admin view.
 */
export async function getStockWaitlistAdminMetrics() {
  const pending = await prisma.stockWaitlist.findMany({
    where: { status: "PENDING" },
    include: {
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          image: true,
          inStock: true,
          category: true,
        },
      },
      variation: {
        select: {
          id: true,
          name: true,
          inStock: true,
          priceBDT: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Group by productId
  const groupedMap = new Map<string, {
    product: any;
    totalSubscribers: number;
    variations: Map<string, { variation: any; count: number }>;
    recentSubscribers: any[];
  }>();

  for (const item of pending) {
    if (!groupedMap.has(item.productId)) {
      groupedMap.set(item.productId, {
        product: item.product,
        totalSubscribers: 0,
        variations: new Map(),
        recentSubscribers: [],
      });
    }

    const group = groupedMap.get(item.productId)!;
    group.totalSubscribers++;

    if (group.recentSubscribers.length < 5) {
      group.recentSubscribers.push({
        id: item.id,
        email: item.email,
        phone: item.phone,
        createdAt: item.createdAt,
        variationName: item.variation?.name || "Any",
      });
    }

    const varKey = item.variationId || "any";
    if (!group.variations.has(varKey)) {
      group.variations.set(varKey, {
        variation: item.variation || { name: "All / Any" },
        count: 0,
      });
    }
    group.variations.get(varKey)!.count++;
  }

  const productDemands = Array.from(groupedMap.values()).map((g) => ({
    product: g.product,
    totalWaiting: g.totalSubscribers,
    variations: Array.from(g.variations.values()),
    recentSubscribers: g.recentSubscribers,
  })).sort((a, b) => b.totalWaiting - a.totalWaiting);

  return {
    totalPendingSubscribers: pending.length,
    distinctProductsCount: groupedMap.size,
    productDemands,
  };
}
