import { prisma } from "@/lib/prisma";
import { sendBackInStockEmail } from "@/lib/email-service";
import { sendTelegramMessage, escapeTelegramHtml } from "@/utils/telegram";
import { dispatchInAppNotification } from "@/lib/notifications/channels/in-app";
import { sendWebPushNotification } from "@/lib/notifications/web-push";
import {
  resolveCustomerTelegramChatId,
  syncTelegramStartUpdatesFallback,
} from "@/lib/notifications/waitlist-telegram";
import {
  PUSH_SUB_PREFIX,
  queueCustomerWhatsAppRestockAlert,
  readWaitlistChannelMeta,
  resolveActiveWhatsAppAccountId,
  resolvePushSubForSubscriber,
} from "@/lib/commerce/waitlist-store";

export async function dispatchWaitlistChannels(params: {
  product: {
    id: string;
    slug: string;
    name: string;
    minPriceBDT: number;
    variations: Array<{ id: string; name: string; priceBDT: number }>;
  };
  selectedVariation: { id: string; name: string; priceBDT: number } | null;
  subscribers: Array<{
    id: string;
    email: string;
    phone: string | null;
    variationId: string | null;
    userId: string | null;
    user?: { name: string | null } | null;
  }>;
  productUrl: string;
  productImageUrl: string;
}) {
  await syncTelegramStartUpdatesFallback();

  const waAccountId = params.subscribers.some((s) => Boolean(s.phone))
    ? await resolveActiveWhatsAppAccountId()
    : null;

  let emailSent = 0;
  let emailFailed = 0;
  let pushSent = 0;
  let inAppSent = 0;
  let whatsappQueued = 0;
  let telegramSent = 0;
  const notifiedIds: string[] = [];

  for (const sub of params.subscribers) {
    const matchedVar = sub.variationId
      ? params.product.variations.find((v) => v.id === sub.variationId) || params.selectedVariation
      : params.selectedVariation;
    const varName = matchedVar?.name;
    const priceBDT = matchedVar?.priceBDT ?? params.product.minPriceBDT;
    let deliveredAnyChannel = false;

    try {
      const emailRes = await sendBackInStockEmail({
        customerEmail: sub.email,
        customerName: sub.user?.name || undefined,
        productName: params.product.name,
        variationName: varName,
        productPriceBDT: priceBDT,
        productImageUrl: params.productImageUrl,
        productUrl: params.productUrl,
      });
      if (emailRes.success) {
        emailSent++;
        deliveredAnyChannel = true;
      } else {
        emailFailed++;
      }
    } catch {
      emailFailed++;
    }

    const meta = await readWaitlistChannelMeta(sub.id);

    try {
      const pushRecord = await resolvePushSubForSubscriber(meta, sub.userId);
      if (pushRecord) {
        const pushRes = await sendWebPushNotification(pushRecord.sub, {
          title: `🔔 স্টক ফিরে এসেছে: ${params.product.name}`,
          body: `${varName ? `${varName} — ` : ""}৳${Math.round(priceBDT)} BDT! দ্রুত অর্ডার করতে ট্যাপ করুন।`,
          url: `/product/${encodeURIComponent(params.product.slug)}`,
          icon: "/icons/icon-192.png",
          tag: `restock-${params.product.id}`,
        });
        if (pushRes.success) {
          pushSent++;
          deliveredAnyChannel = true;
        } else if (pushRes.gone) {
          await prisma.siteSetting.deleteMany({ where: { key: `${PUSH_SUB_PREFIX}${pushRecord.hash}` } });
        }
      }
      if (sub.userId) {
        const inAppRes = await dispatchInAppNotification({
          userId: sub.userId,
          type: "SYSTEM",
          title: `স্টক ফিরে এসেছে: ${params.product.name}`,
          message: `${varName ? `${varName} (` : "("}৳${Math.round(priceBDT)} BDT) এখন অর্ডারের জন্য উপলব্ধ।`,
          link: `/product/${encodeURIComponent(params.product.slug)}`,
        });
        if (inAppRes.success) {
          inAppSent++;
          deliveredAnyChannel = true;
        }
      }
    } catch {}

    if (sub.phone && waAccountId) {
      try {
        const queued = await queueCustomerWhatsAppRestockAlert({
          accountId: waAccountId,
          phone: sub.phone,
          waitlistId: sub.id,
          productName: params.product.name,
          variationName: varName,
          priceBDT,
          productUrl: params.productUrl,
        });
        if (queued) {
          whatsappQueued++;
          deliveredAnyChannel = true;
        }
      } catch {}
    }

    try {
      const chatId = await resolveCustomerTelegramChatId({
        directChatId: meta.telegramChatId,
        username: meta.telegramUsername,
        email: sub.email,
      });
      if (chatId) {
        const tgHtml =
          `🔔 <b>স্টক ফিরে এসেছে! — AI Haat</b>\n\n` +
          `📦 <b>প্রোডাক্ট:</b> ${escapeTelegramHtml(params.product.name)}\n` +
          (varName ? `🏷️ <b>প্ল্যান:</b> ${escapeTelegramHtml(varName)}\n` : "") +
          `💰 <b>দাম:</b> <b>৳${Math.round(priceBDT)} BDT</b>\n\n` +
          `🚀 <a href="${params.productUrl}">এখনই অর্ডার করুন</a>`;
        const tgRes = await sendTelegramMessage(tgHtml, { chatId });
        if (tgRes.success) {
          telegramSent++;
          deliveredAnyChannel = true;
        }
      }
    } catch {}

    if (deliveredAnyChannel) {
      notifiedIds.push(sub.id);
    }
  }

  if (
    whatsappQueued > 0 &&
    process.env.WHATSAPP_ENABLED === "true" &&
    process.env.WHATSAPP_SENDING_ENABLED === "true"
  ) {
    import("@/lib/whatsapp/cron")
      .then(({ runDueBatch }) => runDueBatch({ maxBatch: Math.min(10, whatsappQueued) }))
      .catch(() => {});
  }

  return {
    emailSent,
    emailFailed,
    pushSent,
    inAppSent,
    whatsappQueued,
    telegramSent,
    notifiedIds,
  };
}
