import { requireAuth, requireAdminMfa, optionalAuth } from "@/lib/auth-guard";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAllOrders, saveOrder, updateOrderStatus, findOrderByNumberOrPhone } from "@/lib/orders-db";
import { sendNewOrderTelegramAlert } from "@/utils/telegram";
import { sendNewOrderWhatsAppAlert } from "@/lib/whatsapp/order-alerts";
import { calculateOrderQuote } from "@/lib/commerce/pricing";
import { logAdminAudit } from "@/lib/audit-logger";
import { getClientIp, checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { isSameOriginMutation } from "@/lib/security/csrf";
import { generateGiftToken } from "@/lib/gifting/product-gifting";
import { checkFeatureEntitlement } from "@/lib/user-control/user-control-service";
import { consentId, META_CONSENT_COOKIE, metaClickCookie, metaUserAgent } from "@/lib/analytics/meta-consent";
import { extractOrderAttribution } from "@/lib/analytics/order-attribution";
import type { Prisma as PrismaNs } from "@prisma/client";

type InputJsonObject = PrismaNs.InputJsonObject;
import { trackServerPurchase } from "@/lib/analytics/server";
import { resolveOrderItemsSourcing } from "@/lib/commerce/order-sourcing";

export const dynamic = "force-dynamic";

const legacyAdminNotePrefix = "Admin note added: ";

function customerOrderNotes(notes: string | null) {
  return notes?.split(/(?:^|\n)\[Admin Note [^\n]*?\]:/)[0] || null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query") || searchParams.get("search");
    const email = searchParams.get("email");
    const phone = searchParams.get("phone");
    const isPublicTracking = searchParams.get("tracking") === "true";
    const singleOrderId = searchParams.get("orderId");
    const deliveryStatusFilter = searchParams.get("deliveryStatus");
    const paymentStatusFilter = searchParams.get("paymentStatus");
    const paymentMethodFilter = searchParams.get("paymentMethod");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "25", 10)));

    // 1. Safe Public Order Tracking Pathway (Lookup by Order ID or Customer Phone, stripped of PII and credentials)
    if (isPublicTracking && query) {
      const cleanQuery = query.trim();
      const digitsOnly = cleanQuery.replace(/\D/g, "");

      try {
        const orConditions: any[] = [
          { orderNumber: cleanQuery },
          { id: cleanQuery },
          { customerPhone: cleanQuery },
        ];

        if (digitsOnly.length >= 8) {
          orConditions.push({ customerPhone: { contains: digitsOnly } });
          if (digitsOnly.startsWith("88") && digitsOnly.length > 10) {
            orConditions.push({ customerPhone: { contains: digitsOnly.substring(2) } });
          }
        }

        const trackedOrders = await prisma.order.findMany({
          where: {
            OR: orConditions,
          },
          include: {
            items: true,
            timelineEvents: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                status: true,
                actor: true,
                note: true,
                createdAt: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        });

        if (trackedOrders && trackedOrders.length > 0) {
          const safeOrders = trackedOrders.map((tracked) => {
            const rawDelivery = tracked.deliveryStatus;
            const rawPayment = tracked.paymentStatus;

            // Safe masking helpers
            const maskPhone = (p: string) => {
              if (!p) return "";
              const clean = p.trim();
              if (clean.length <= 6) return "***";
              return clean.slice(0, 3) + "****" + clean.slice(-4);
            };

            const maskName = (n: string) => {
              if (!n) return "Customer";
              const parts = n.trim().split(" ");
              return parts
                .map((pt) => (pt.length > 1 ? pt[0] + "*".repeat(Math.min(pt.length - 1, 4)) : pt))
                .join(" ");
            };

            const maskEmail = (e: string) => {
              if (!e || !e.includes("@")) return "";
              const [userPart, domain] = e.split("@");
              const maskedUser = userPart.length > 2 ? userPart.slice(0, 2) + "***" : userPart[0] + "***";
              return `${maskedUser}@${domain}`;
            };

            return {
              id: tracked.orderNumber || tracked.id,
              orderNumber: tracked.orderNumber || tracked.id,
              customerName: maskName(tracked.customerName),
              customerPhone: maskPhone(tracked.customerPhone),
              customerEmail: maskEmail(tracked.customerEmail),
              items: tracked.items.map((it) => ({
                id: it.id,
                productId: it.productId,
                productName: it.productName,
                variationName: it.variationName,
                quantity: it.quantity,
                priceBDT: it.priceBDT,
                image: it.image || null,
                deliveryStatus: it.deliveryStatus,
                fulfillmentType: it.fulfillmentType,
              })),
              totalBDT: tracked.totalBDT,
              subtotalBDT: tracked.subtotalBDT,
              discountBDT: tracked.discountBDT,
              paymentMethod: tracked.paymentMethod,
              trxId: tracked.trxId ? tracked.trxId.slice(0, 4) + "****" : undefined,
              paymentStatus:
                rawPayment === "VERIFIED" ? "Completed" : rawPayment === "FAILED" ? "Failed" : "Pending",
              rawPaymentStatus: rawPayment,
              deliveryStatus:
                rawDelivery === "DELIVERED"
                  ? "Delivered"
                  : rawDelivery === "CANCELLED"
                  ? "Cancelled"
                  : rawDelivery === "PROCESSING"
                  ? "Processing"
                  : rawDelivery === "PREPARING"
                  ? "Preparing"
                  : "Order Placed",
              rawDeliveryStatus: rawDelivery,
              timelineEvents: tracked.timelineEvents.filter((event) => !event.note?.startsWith(legacyAdminNotePrefix)),
              isGift: tracked.isGift || false,
              recipientName: tracked.recipientName || null,
              giftClaimToken: null, // AUDIT-002: Never leak claim tokens in public tracking
              date: tracked.createdAt.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }),
              createdAt: tracked.createdAt.toISOString(),
              updatedAt: tracked.updatedAt.toISOString(),
            };
          });

          return NextResponse.json({
            success: true,
            orders: safeOrders,
          });
        }
      } catch (err) {
        console.warn("[Prisma Public Tracking Warning]:", err);
      }

      // Fallback tracking via JSON DB
      const localMatches = findOrderByNumberOrPhone(cleanQuery);
      if (localMatches.length > 0) {
        const stripped = localMatches.map((o) => ({
          id: o.orderNumber || o.id,
          orderNumber: o.orderNumber || o.id,
          customerName: o.customerName ? o.customerName[0] + "***" : "Customer",
          customerPhone: o.customerPhone ? o.customerPhone.slice(0, 3) + "****" + o.customerPhone.slice(-4) : "",
          customerEmail: o.customerEmail ? o.customerEmail.slice(0, 2) + "***" : "",
          items: (o.items || []).map((it: any) => ({
            id: it.id || it.productId,
            productId: it.productId,
            productName: it.productName || it.name,
            variationName: it.variationName,
            quantity: it.quantity,
            priceBDT: it.priceBDT || 0,
            image: it.image || null,
          })),
          totalBDT: o.totalBDT,
          subtotalBDT: o.subtotalBDT || o.totalBDT,
          discountBDT: o.discountBDT || 0,
          paymentMethod: o.paymentMethod,
          trxId: o.trxId ? o.trxId.slice(0, 4) + "****" : undefined,
          paymentStatus: o.paymentStatus,
          rawPaymentStatus: o.paymentStatus === "Completed" ? "VERIFIED" : o.paymentStatus === "Failed" ? "FAILED" : "PENDING",
          deliveryStatus: o.deliveryStatus,
          rawDeliveryStatus:
            o.deliveryStatus === "Delivered"
              ? "DELIVERED"
              : o.deliveryStatus === "Cancelled"
              ? "CANCELLED"
              : o.deliveryStatus === "Preparing"
              ? "PREPARING"
              : o.deliveryStatus === "Processing"
              ? "PROCESSING"
              : "ORDER_PLACED",
          timelineEvents: [],
          isGift: Boolean(o.isGift),
          recipientName: o.recipientName || null,
          giftClaimToken: null, // AUDIT-002: Never leak claim tokens in public tracking
          date: o.date || "Recently",
          createdAt: o.createdAt || new Date().toISOString(),
          updatedAt: o.updatedAt || new Date().toISOString(),
        }));
        return NextResponse.json({ success: true, orders: stripped });
      }

      return NextResponse.json({ success: true, orders: [] });
    }

    // 2. Authenticated Order Fetching (All listings require session)
    const auth = await requireAuth();
    if (auth instanceof NextResponse) {
      return auth;
    }

    const { user } = auth;
    const isAdmin = user.role === "ADMIN";

    // 3. Single Detailed Order Retrieval
    if (singleOrderId) {
      const cleanId = singleOrderId.trim();
      const whereSingle: any = {
        OR: [{ id: cleanId }, { orderNumber: cleanId }],
      };

      if (!isAdmin) {
        whereSingle.AND = [
          {
            OR: [
              { userId: user.id },
              { userId: null, customerEmail: user.email.toLowerCase().trim() },
            ],
          },
        ];
      }

      const orderDetail = await prisma.order.findFirst({
        where: whereSingle,
        include: {
          items: {
            include: {
              deliveredKeys: {
                select: {
                  id: true,
                  productName: true,
                  accountType: true,
                  warrantyExpiresAt: true,
                  isReplacement: true,
                  deliveredAt: true,
                },
              },
              digitalStocks: isAdmin
                ? {
                    select: {
                      id: true,
                      status: true,
                      type: true,
                      batchRef: true,
                      costPriceBDT: true,
                      notes: true,
                      supplier: { select: { name: true, code: true, telegram: true } },
                      batch: {
                        select: {
                          batchRef: true,
                          supplier: { select: { name: true, code: true, telegram: true } },
                        },
                      },
                    },
                  }
                : false,
            },
          },
          deliveredKeys: {
            select: {
              id: true,
              orderItemId: true,
              productName: true,
              accountType: true,
              instructions: true,
              warrantyExpiresAt: true,
              isReplacement: true,
              deliveredAt: true,
            },
          },
          timelineEvents: {
            orderBy: { createdAt: "desc" },
          },
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              role: true,
              walletBalanceBDT: true,
              createdAt: true,
            },
          },
        },
      });

      if (!orderDetail) {
        return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
      }

      const { metaConsentId, metaAttribution, ...visibleOrder } = orderDetail;
      if (isAdmin) {
        const sourcingMap = await resolveOrderItemsSourcing(visibleOrder.items);
        return NextResponse.json({
          success: true,
          order: {
            ...visibleOrder,
            items: visibleOrder.items.map((it) => ({
              ...it,
              sourcing: sourcingMap.get(it.id),
            })),
          },
        });
      }
      return NextResponse.json({
        success: true,
        order: {
          ...visibleOrder,
          notes: customerOrderNotes(visibleOrder.notes),
          timelineEvents: visibleOrder.timelineEvents.filter((event) => !event.note?.startsWith(legacyAdminNotePrefix)),
        },
      });
    }

    // 4. Query Prisma MySQL Database with Multi-filtering & Server Pagination
    try {
      const whereClause: any = {};

      if (!isAdmin) {
        // Non-admin can ONLY view their own orders
        whereClause.OR = [
          { userId: user.id },
          { userId: null, customerEmail: user.email.toLowerCase().trim() },
        ];
      } else {
        // Admin filters
        if (deliveryStatusFilter && deliveryStatusFilter !== "ALL") {
          whereClause.deliveryStatus = deliveryStatusFilter;
        }

        if (paymentStatusFilter && paymentStatusFilter !== "ALL") {
          whereClause.paymentStatus = paymentStatusFilter;
        }

        // Traffic source filter. "direct" matches orders with no UTM source.
        const utmSourceFilter = searchParams.get("utmSource");
        if (utmSourceFilter && utmSourceFilter !== "ALL") {
          whereClause.utmSource = utmSourceFilter === "direct" ? null : utmSourceFilter.slice(0, 120);
        }

        if (paymentMethodFilter && paymentMethodFilter !== "ALL") {
          whereClause.paymentMethod = paymentMethodFilter;
        }

        if (email) {
          const cleanEmail = email.trim().toLowerCase();
          whereClause.OR = [
            { customerEmail: { equals: cleanEmail } },
            { user: { email: { equals: cleanEmail } } },
          ];
        }

        if (phone) {
          whereClause.customerPhone = { contains: phone.trim() };
        }

        if (startDate || endDate) {
          whereClause.createdAt = {};
          if (startDate) whereClause.createdAt.gte = new Date(startDate);
          if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            whereClause.createdAt.lte = end;
          }
        }

        if (query) {
          const clean = query.trim();
          whereClause.OR = [
            { orderNumber: { contains: clean } },
            { id: { contains: clean } },
            { customerName: { contains: clean } },
            { customerEmail: { contains: clean } },
            { customerPhone: { contains: clean } },
            { trxId: { contains: clean } },
          ];
        }
      }

      const total = await prisma.order.count({ where: whereClause });
      const totalPages = Math.ceil(total / pageSize);
      const skip = (page - 1) * pageSize;

      const dbOrders = await prisma.order.findMany({
        where: whereClause,
        include: {
          items: true,
          deliveredKeys: {
            select: {
              id: true,
              productName: true,
              accountType: true,
              deliveredAt: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: pageSize,
      });

      const productIds = Array.from(
        new Set(
          dbOrders.flatMap((o) =>
            o.items.map((it) => it.productId).filter((id): id is string => Boolean(id))
          )
        )
      );
      const linkedProducts = productIds.length
        ? await prisma.product.findMany({
            where: {
              OR: [{ id: { in: productIds } }, { slug: { in: productIds } }],
              status: { not: "ARCHIVED" },
            },
            select: { id: true, slug: true },
          })
        : [];
      const slugLookup = new Map<string, string>();
      for (const p of linkedProducts) {
        slugLookup.set(p.id, p.slug);
        slugLookup.set(p.slug, p.slug);
      }

      const sourcingMap = isAdmin
        ? await resolveOrderItemsSourcing(dbOrders.flatMap((o) => o.items))
        : null;

      const formatted = dbOrders.map((o) => ({
        id: o.orderNumber || o.id,
        orderNumber: o.orderNumber || o.id,
        userId: o.userId,
        customerName: o.customerName,
        customerEmail: o.customerEmail,
        customerPhone: o.customerPhone,
        items: o.items.map((it) => ({
          id: it.id,
          productId: it.productId,
          productSlug: it.productId ? slugLookup.get(it.productId) || null : null,
          productName: it.productName,
          variationName: it.variationName,
          quantity: it.quantity,
          priceBDT: it.priceBDT,
          image: it.image,
          deliveryStatus: it.deliveryStatus,
          fulfillmentType: it.fulfillmentType,
          ...(isAdmin && sourcingMap ? { sourcing: sourcingMap.get(it.id) } : {}),
        })),
        totalBDT: o.totalBDT,
        subtotalBDT: o.subtotalBDT,
        discountBDT: o.discountBDT,
        paymentMethod: o.paymentMethod,
        senderNumber: o.senderNumber,
        trxId: o.trxId,
        paymentStatus: o.paymentStatus === "VERIFIED" ? "Completed" : o.paymentStatus === "FAILED" ? "Failed" : "Pending",
        deliveryStatus:
          o.deliveryStatus === "DELIVERED"
            ? "Delivered"
            : o.deliveryStatus === "CANCELLED"
            ? "Cancelled"
            : o.deliveryStatus === "PROCESSING"
            ? "Processing"
            : o.deliveryStatus === "PREPARING"
            ? "Preparing"
            : "Order Placed",
        rawDeliveryStatus: o.deliveryStatus,
        rawPaymentStatus: o.paymentStatus,
        notes: isAdmin ? o.notes : customerOrderNotes(o.notes),
        hasDeliveredKeys: o.deliveredKeys.length > 0,
        isGift: o.isGift || false,
        recipientName: o.recipientName || null,
        recipientEmail: o.recipientEmail || null,
        recipientPhone: o.recipientPhone || null,
        giftMessage: o.giftMessage || null,
        giftTheme: o.giftTheme || "neon",
        giftWrapOpened: o.giftWrapOpened || false,
        giftOpenedAt: o.giftOpenedAt ? o.giftOpenedAt.toISOString() : null,
        giftClaimToken: o.giftClaimToken || null,
        date: o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Today",
        createdAt: o.createdAt.toISOString(),
        updatedAt: o.updatedAt.toISOString(),
      }));

      return NextResponse.json({
        success: true,
        orders: formatted,
        pagination: {
          page,
          pageSize,
          total,
          totalPages,
        },
      });
    } catch (dbErr) {
      console.warn("[Prisma GET Orders fallback to JSON]:", dbErr);
    }

    // 5. Fallback to Local JSON DB (with strict ownership filtering)
    let localOrders = getAllOrders();
    if (!isAdmin) {
      localOrders = localOrders.filter((o) => o.userId
        ? o.userId === user.id
        : o.customerEmail?.toLowerCase() === user.email.toLowerCase());
    } else {
      if (email) {
        localOrders = localOrders.filter((o) => o.customerEmail?.toLowerCase() === email.toLowerCase());
      }
      if (phone) {
        localOrders = localOrders.filter((o) => o.customerPhone?.includes(phone));
      }
    }

    const strippedLocal = localOrders.map((o) => ({
      ...o,
      credentialsDelivered: undefined,
    }));

    return NextResponse.json({
      success: true,
      orders: strippedLocal,
      pagination: {
        page: 1,
        pageSize: strippedLocal.length,
        total: strippedLocal.length,
        totalPages: 1,
      },
    });
  } catch (error: any) {
    console.error("[Orders GET Error]:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  // Signed-in customers use the full flow. No session means guest checkout (no account, no renewals/gifts).
  const auth = await optionalAuth();
  if (auth instanceof NextResponse) return auth;
  const user = auth ? auth.user : null;
  let customerEmail = user ? user.email.trim().toLowerCase() : "";
  // CSRF Defense
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ error: "Cross-site request forgery blocked" }, { status: 403 });
  }

  // Rate Limiting (15 order creation attempts per 10 minutes per IP/User)
  const clientIp = getClientIp(req);
  const limiter = checkRateLimit(`order_post:${clientIp}`, 15, 10 * 60 * 1000);
  if (!limiter.allowed) {
    return rateLimitResponse(limiter.retryAfterMs, "Too many order attempts. Please wait a few minutes.");
  }

  try {
    const body = await req.json();
    const orderAttribution = extractOrderAttribution({
      cookieHeader: req.headers.get("cookie"),
      payload: body,
      ga4MeasurementId: process.env.GA4_MEASUREMENT_ID ?? null,
    });
    const {
      orderNumber,
      orderId,
      customerName,
      customerPhone,
      items,
      couponCode,
      paymentMethod,
      senderNumber,
      trxId,
      notes,
      isRenewal,
      renewedFromOrderId,
      renewedFromKeyId,
      renewalContext,
      utmSource, utmMedium, utmCampaign, utmContent, utmTerm, landingPage, referrer,
      // Direct Product Gifting Fields
      isGift,
      recipientName,
      recipientEmail,
      recipientPhone,
      giftMessage,
      giftTheme,
      hidePriceOnGift,
    } = body;

    if (!customerName || !customerPhone || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Missing required order fields." }, { status: 400 });
    }

    // 0. Server-Enforced Feature Entitlement & Account Restriction Check
    if (!user) {
      const guestEmail = typeof body.customerEmail === "string" ? body.customerEmail.trim().toLowerCase() : "";
      if (guestEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
        return NextResponse.json({ error: "A valid email is required for guest checkout." }, { status: 400 });
      }
      if (isRenewal || renewedFromOrderId || renewedFromKeyId || isGift) {
        return NextResponse.json({ error: "Please sign in to renew or gift a product." }, { status: 401 });
      }
      customerEmail = guestEmail;
    }

    const entitlement = user
      ? await checkFeatureEntitlement(user.id, "SHOPPING_PURCHASE", { action: "PURCHASE" })
      : { allowed: true, reason: undefined as string | undefined };
    if (!entitlement.allowed) {
      return NextResponse.json(
        { error: entitlement.reason || "Order placement is currently restricted for your account." },
        { status: 403 }
      );
    }

    let previousOrderId: string | null = null;
    if (isRenewal || renewedFromOrderId || renewedFromKeyId) {
      if (!user) return NextResponse.json({ error: "Please sign in to renew a product." }, { status: 401 });
      const previousOrder = await prisma.order.findFirst({
        where: {
          userId: user.id,
          OR: [{ id: renewedFromOrderId || "" }, { orderNumber: renewedFromOrderId || "" }],
          ...(renewedFromKeyId ? { deliveredKeys: { some: { id: renewedFromKeyId } } } : {}),
        },
        select: { id: true },
      });
      if (!previousOrder) return NextResponse.json({ error: "Renewal order not found." }, { status: 404 });
      previousOrderId = previousOrder.id;
    }

    // 1. Server-Authoritative Price & Coupon Recalculation
    const priceCalculation = await calculateOrderQuote(
      items.map((it: any) => ({
        productId: it.productId || it.id || "",
        variationId: it.variationId || it.selectedVariation?.id || null,
        productName: it.productName || it.name || "",
        variationName: it.variationName || it.selectedVariation?.name || "",
        quantity: Number(it.quantity) || 1,
      })),
      couponCode
    );

    if (!priceCalculation.isValid) {
      return NextResponse.json({ error: priceCalculation.error || "Invalid items in order." }, { status: 400 });
    }

    const { quote } = priceCalculation;
    // V10 FIX: Always generate order ID server-side — never trust client-supplied IDs
    // SECURITY FIX: Use crypto-grade random bytes for order ID (4B+ possibilities vs 90K)
    const { randomBytes } = require("crypto");
    const generatedNumber = `AH-${randomBytes(4).toString("hex").toUpperCase()}`;
    const generatedGiftToken = isGift ? generateGiftToken() : null;
    const now = new Date();
    const advertisingId = consentId(req.cookies?.get(META_CONSENT_COOKIE)?.value);
    const advertisingConsent = advertisingId
      ? await prisma.advertisingConsent.findUnique({ where: { id: advertisingId } }).catch(() => null)
      : null;
    const dateFormatted = now.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const newOrder = {
      id: generatedNumber,
      orderNumber: generatedNumber,
      customerName,
      userId: user?.id ?? undefined,
      customerEmail,
      customerPhone,
      items: quote.items,
      totalBDT: quote.totalBDT,
      subtotalBDT: quote.subtotalBDT,
      discountBDT: quote.discountBDT,
      couponCode: quote.couponCode,
      paymentMethod: paymentMethod || "gateway",
      senderNumber: senderNumber || "",
      trxId: trxId || "",
      paymentStatus: "Pending" as any,
      deliveryStatus: "Order Placed" as any,
      notes: notes || "",
      isGift: Boolean(isGift),
      recipientName: recipientName ? String(recipientName).trim() : undefined,
      recipientEmail: recipientEmail ? String(recipientEmail).trim().toLowerCase() : undefined,
      recipientPhone: recipientPhone ? String(recipientPhone).trim() : undefined,
      giftMessage: giftMessage ? String(giftMessage).trim() : undefined,
      giftTheme: giftTheme ? String(giftTheme).trim() : "neon",
      hidePriceOnGift: hidePriceOnGift !== undefined ? Boolean(hidePriceOnGift) : true,
      giftClaimToken: generatedGiftToken || undefined,
      giftClaimUrl: generatedGiftToken ? `/gift/${generatedGiftToken}` : undefined,
      date: dateFormatted,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

      const isPriv = (ip: string) => {
        const c = ip.trim().replace(/^::ffff:/i, "");
        return !c || c === "127.0.0.1" || c === "::1" || c.startsWith("10.") || c.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(c);
      };
      const xffParts = (req.headers.get("x-forwarded-for") || "").split(",").map((s) => s.trim().replace(/^::ffff:/i, ""));
      const publicXff = xffParts.find((c) => c && !isPriv(c));
      const realIp = (req.headers.get("x-real-ip") || "").trim().replace(/^::ffff:/i, "");
      const hostingerIp = publicXff || (realIp && !isPriv(realIp) ? realIp : null);
      const silentIpGeo = {
        clientIpAddress: hostingerIp,
        country: null,
        city: null,
        state: null,
        zipCode: null,
      };

    // 2. Save Order to Prisma MySQL with atomic coupon consumption
    await prisma.$transaction(async (tx) => {
        await tx.order.create({
          data: {
            id: generatedNumber,
            orderNumber: generatedNumber,
            userId: user?.id ?? null,
            customerName,
            customerEmail,
            ...(advertisingConsent && advertisingConsent.expiresAt > now ? {
              metaConsentId: advertisingConsent.id,
              metaAttribution: {
                fbp: metaClickCookie(req.cookies.get("_fbp")?.value) ?? null,
                fbc: metaClickCookie(req.cookies.get("_fbc")?.value) ?? null,
                userAgent: metaUserAgent(req.headers.get("user-agent")) ?? null,
                clientIpAddress: silentIpGeo.clientIpAddress ?? null,
                ipCountry: silentIpGeo.country ?? null,
                ipCity: silentIpGeo.city ?? null,
                ipState: silentIpGeo.state ?? null,
                ipZipCode: silentIpGeo.zipCode ?? null,
              },
            } : {}),
            customerPhone,
            notes: notes || null,
            subtotalBDT: quote.subtotalBDT,
            discountBDT: quote.discountBDT,
            totalBDT: quote.totalBDT,
            paymentMethod: paymentMethod || "gateway",
            senderNumber: senderNumber || null,
            trxId: trxId || null,
            paymentStatus: "PENDING",
            deliveryStatus: "ORDER_PLACED",
            isRenewal: Boolean(isRenewal),
            renewedFromOrderId: previousOrderId,
            costPriceTotalBDT: quote.costPriceTotalBDT || null,
            // Direct Product Gifting
            isGift: Boolean(isGift),
            recipientName: recipientName ? String(recipientName).trim() : null,
            recipientEmail: recipientEmail ? String(recipientEmail).trim().toLowerCase() : null,
            recipientPhone: recipientPhone ? String(recipientPhone).trim() : null,
            giftMessage: giftMessage ? String(giftMessage).trim() : null,
            giftTheme: giftTheme ? String(giftTheme).trim() : "neon",
            hidePriceOnGift: hidePriceOnGift !== undefined ? Boolean(hidePriceOnGift) : true,
            giftClaimToken: generatedGiftToken,
            // Marketing Attribution (truncated for safety)
            // Sanitized attribution (see src/lib/analytics/order-attribution.ts). Never affects pricing or payment.
            utmSource: orderAttribution.utmSource ?? undefined,
            utmMedium: orderAttribution.utmMedium ?? undefined,
            utmCampaign: orderAttribution.utmCampaign ?? undefined,
            utmContent: typeof utmContent === 'string' ? utmContent.slice(0, 200) : undefined,
            utmTerm: typeof utmTerm === 'string' ? utmTerm.slice(0, 200) : undefined,
            landingPage: orderAttribution.landingPage ?? undefined,
            referrer: orderAttribution.referrer ?? undefined,
            fbclid: orderAttribution.fbclid ?? undefined,
            gclid: orderAttribution.gclid ?? undefined,
            ga4ClientId: orderAttribution.ga4ClientId ?? undefined,
            ga4SessionId: orderAttribution.ga4SessionId ?? undefined,
            attributionData: (orderAttribution.attributionData ?? undefined) as InputJsonObject | undefined,
            items: {
              create: quote.items.map((p: any) => ({
                productId: p.productId,
                variationId: p.variationId || null,
                productName: p.productName,
                variationName: p.variationName,
                priceBDT: p.priceBDT,
                costPriceBDT: p.costPriceBDT || null,
                quantity: p.quantity,
                image: p.image || null,
                fulfillmentType: p.fulfillmentType || "AUTO_STOCK",
                warrantyDaysAtPurchase: p.warrantyDays || 30,
                refundWindowDaysAtPurchase: p.refundWindowDays || 7,
                replacementAllowedAtPurchase: p.replacementAllowed ?? true,
                refundAllowedAtPurchase: p.refundAllowed ?? true,
                renewedFromKeyId: renewedFromKeyId || null,
                renewalContext: renewalContext || null,
              })),
            },
            timelineEvents: {
              create: {
                status: "ORDER_PLACED",
                actor: "CUSTOMER",
                note: `Order placed via ${paymentMethod || "gateway"}. Total: ৳${quote.totalBDT}`,
              },
            },
          },
        });

        // V9 FIX: Atomic coupon consumption INSIDE the transaction
        if (quote.couponId) {
          await tx.$executeRaw`
            UPDATE coupons SET usedCount = usedCount + 1 
            WHERE id = ${quote.couponId} AND usedCount < usageLimit
          `;
        }
    });

    // 3. Backup to JSON
    try {
      saveOrder(newOrder);
    } catch (backupError) {
      console.warn("[Order backup warning]:", backupError);
    }

    // 3.0b Auto-sync checkout phone/location into customer profile (non-blocking)
    try {
      const cleanPhone = typeof customerPhone === "string" ? customerPhone.trim() : "";
      if (user && cleanPhone && cleanPhone.length <= 30 && prisma.user?.updateMany) {
        await prisma.user.updateMany({
          where: { id: user.id, OR: [{ phone: null }, { phone: "" }] },
          data: { phone: cleanPhone },
        });
      }
      const bCity = (body.billing?.city || body.city || "").trim();
      const bCountry = (body.billing?.country || body.country || "").trim();
      const bState = (body.billing?.state || body.state || "").trim();
      const bZip = (body.billing?.postcode || body.zipCode || "").trim();
      if (user && (bCity || bCountry || bState || bZip) && prisma.siteSetting?.findUnique) {
        const key = `user_profile_ext:${user.id}`;
        const row = await prisma.siteSetting.findUnique({ where: { key } });
        const cur = row?.value ? JSON.parse(row.value) : {};
        const next = {
          ...cur,
          ...(!cur.city && bCity ? { city: bCity } : {}),
          ...(!cur.country && bCountry ? { country: bCountry } : {}),
          ...(!cur.state && bState ? { state: bState } : {}),
          ...(!cur.zipCode && bZip ? { zipCode: bZip } : {}),
        };
        await prisma.siteSetting.upsert({
          where: { key },
          create: { key, value: JSON.stringify(next) },
          update: { value: JSON.stringify(next) },
        });
      }
    } catch (syncErr) {
      console.warn("[Checkout Profile Sync Warning]:", syncErr);
    }

    // 3.0 Mark Abandoned Cart Converted (suppress recovery emails)
    if (customerEmail) {
      try {
        const { markCartConverted } = await import("@/lib/commerce/abandoned-cart");
        await markCartConverted(customerEmail, generatedNumber);
      } catch (cartConvErr) {
        console.warn("[Cart Conversion Guard Warning]:", cartConvErr);
      }
    }

    // Link the checkout draft cookie (if any) to this order so abandonment suppression is token-based.
    const { linkCheckoutDraftToOrder } = await import("@/lib/growth/abandoned-checkout");
    await linkCheckoutDraftToOrder(req.cookies?.get("aihaat_checkout_draft")?.value, generatedNumber);
    // Renewal engine: link the /renew/[token] subscription to this order (status stays active until paid).
    const { linkRenewalToOrder } = await import("@/lib/growth/subscriptions");
    await linkRenewalToOrder(req.cookies?.get("aihaat_renewal_token")?.value, generatedNumber);

    // 3.1 Affiliate Commission Attribution (non-blocking)
    try {
      const cookieHeader = req.headers.get("cookie") || "";
      let refCode = body.refCode || body.referralCode;
      if (!refCode && cookieHeader.includes("aihaat_ref=")) {
        const match = cookieHeader.match(/aihaat_ref=([^;]+)/);
        if (match) refCode = decodeURIComponent(match[1]);
      }
      if (!refCode && quote.couponCode && (quote.couponCode.startsWith("REF-") || quote.couponCode.startsWith("AH-"))) {
        refCode = quote.couponCode;
      }

      if (refCode) {
        const { attributeOrderToAffiliate } = await import("@/lib/commerce/affiliates");
        await attributeOrderToAffiliate(generatedNumber, refCode);
      }
    } catch (affErr) {
      console.warn("[Affiliate Order Attribution Warning]:", affErr);
    }

    // 4. Dispatch Centralized ORDER_CREATED Notification Event (In-App + Email)
    try {
      const { dispatchNotificationEvent, NOTIFICATION_EVENTS } = await import("@/lib/notifications");
      await dispatchNotificationEvent({
        eventType: NOTIFICATION_EVENTS.ORDER_CREATED,
        entityType: "ORDER",
        entityId: generatedNumber,
        userId: user?.id ?? undefined,
        recipientEmail: customerEmail,
        recipientPhone: customerPhone,
        dedupeKey: `order_created_${generatedNumber}`,
        payload: {
          orderId: generatedNumber,
          orderNumber: generatedNumber,
          customerName,
          customerEmail,
          customerPhone,
          items: (quote.items || []).map((p: any) => ({
            productName: p.productName,
            variationName: p.variationName,
            quantity: p.quantity,
            priceBDT: p.priceBDT,
          })),
          totalBDT: quote.totalBDT,
          paymentMethod: paymentMethod || "gateway",
          orderUrl: `https://aihaat.shop/dashboard/orders`,
        },
      });
    } catch (notifErr) {
      console.warn("[Order Created Notification Warning]:", notifErr);
    }

    // 5. Dispatch Telegram & WhatsApp Order Alerts (if configured)
    try {
      await sendNewOrderTelegramAlert({
        orderNumber: generatedNumber,
        customerName,
        customerPhone,
        customerEmail: customerEmail || "customer@aihaat.shop",
        items: quote.items || [],
        totalBDT: quote.totalBDT,
        paymentMethod: paymentMethod || "gateway",
        senderNumber: senderNumber || undefined,
        trxId: trxId || undefined,
        notes,
      });
    } catch (teleErr) {
      console.warn("[Telegram Dispatch Warning]:", teleErr);
    }

    try {
      await sendNewOrderWhatsAppAlert({
        orderNumber: generatedNumber,
        customerName,
        customerPhone,
        customerEmail: customerEmail || "customer@aihaat.shop",
        items: quote.items || [],
        totalBDT: quote.totalBDT,
        paymentMethod: paymentMethod || "gateway",
        senderNumber: senderNumber || undefined,
        trxId: trxId || undefined,
        notes,
      });
    } catch (waErr) {
      console.warn("[WhatsApp Order Alert Warning]:", waErr);
    }

    return NextResponse.json({
      success: true,
      message: "Order placed successfully",
      order: newOrder,
      isGift: Boolean(isGift),
      giftClaimToken: generatedGiftToken,
      giftClaimUrl: generatedGiftToken ? `/gift/${generatedGiftToken}` : null,
    });
  } catch (error: any) {
    console.error("[Orders POST Error]:", error);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  const { user } = auth;

  try {
    const body = await req.json();
    const {
      orderId,
      orderNumber,
      paymentStatus,
      deliveryStatus,
      credentialsDelivered,
      deliveryInstructions,
      downloadUrl,
      cancelReason,
      adminNote,
    } = body;

    const targetId = orderNumber || orderId;
    if (!targetId) {
      return NextResponse.json({ error: "Missing orderId" }, { status: 400 });
    }

    // Fetch current order from DB to validate state transition
    const existing = await prisma.order.findFirst({
      where: {
        OR: [{ orderNumber: targetId }, { id: targetId }],
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const updateData: any = { updatedAt: new Date() };
    const timelineNotes: string[] = [];

    // State transition checks
    if (paymentStatus) {
      const normalizedPayment =
        paymentStatus.toUpperCase() === "COMPLETED" || paymentStatus.toUpperCase() === "VERIFIED"
          ? "VERIFIED"
          : paymentStatus.toUpperCase() === "FAILED"
          ? "FAILED"
          : "PENDING";

      if (existing.paymentStatus !== normalizedPayment) {
        updateData.paymentStatus = normalizedPayment;
        timelineNotes.push(`Payment status changed from ${existing.paymentStatus} to ${normalizedPayment}`);
      }
    }

    if (deliveryStatus) {
      const normalizedDelivery =
        deliveryStatus.toUpperCase() === "DELIVERED"
          ? "DELIVERED"
          : deliveryStatus.toUpperCase() === "CANCELLED"
          ? "CANCELLED"
          : deliveryStatus.toUpperCase() === "PROCESSING"
          ? "PROCESSING"
          : deliveryStatus.toUpperCase() === "PREPARING"
          ? "PREPARING"
          : "ORDER_PLACED";

      if (normalizedDelivery === "DELIVERED" &&
        (!existing.userId || existing.paymentStatus !== "VERIFIED" || existing.deliveryStatus === "CANCELLED" ||
          (updateData.paymentStatus && updateData.paymentStatus !== "VERIFIED"))) {
        return NextResponse.json({ error: "Verify payment on an account-owned order before marking it delivered." }, { status: 409 });
      }

      // Validate legal transition: DELIVERED -> PENDING without revocation is blocked
      if (existing.deliveryStatus === "DELIVERED" && normalizedDelivery === "ORDER_PLACED") {
        return NextResponse.json(
          { error: "Illegal state transition: Cannot reset a DELIVERED order to ORDER_PLACED directly." },
          { status: 400 }
        );
      }

      if (existing.deliveryStatus !== normalizedDelivery) {
        updateData.deliveryStatus = normalizedDelivery;
        timelineNotes.push(`Delivery status changed from ${existing.deliveryStatus} to ${normalizedDelivery}`);
      }
    }

    if (adminNote) {
      const combinedNotes = existing.notes
        ? `${existing.notes}\n[Admin Note ${new Date().toLocaleDateString()}]: ${adminNote}`
        : `[Admin Note ${new Date().toLocaleDateString()}]: ${adminNote}`;
      updateData.notes = combinedNotes;
      timelineNotes.push(`Admin note added: "${adminNote}"`);
    }

    // Perform atomic update
    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: existing.id },
        data: updateData,
      });

      for (const note of timelineNotes) {
        await tx.orderTimelineEvent.create({
          data: {
            orderId: existing.id,
            status: updateData.deliveryStatus || existing.deliveryStatus,
            actor: "ADMIN",
            actorEmail: user.email,
            note,
          },
        });
      }

      return ord;
    });

    // Award Loyalty Coins if payment verified and user exists
    if (updateData.paymentStatus === "VERIFIED") {
      await trackServerPurchase(existing.id);
      try {
        const { awardCoinsForOrder } = await import("@/lib/loyalty/coins");
        await awardCoinsForOrder(existing.id);
      } catch (coinErr) {
        console.warn("[Loyalty Coins Warning]:", coinErr);
      }
    }

    // Log admin audit event
    await logAdminAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: "ORDER_STATUS_UPDATE",
      targetType: "ORDER",
      targetId: existing.orderNumber,
      details: {
        previousDeliveryStatus: existing.deliveryStatus,
        newDeliveryStatus: updateData.deliveryStatus,
        previousPaymentStatus: existing.paymentStatus,
        newPaymentStatus: updateData.paymentStatus,
        cancelReason: cancelReason || null,
      },
    });

    // Sync to JSON fallback
    updateOrderStatus(targetId, {
      paymentStatus,
      deliveryStatus,
      credentialsDelivered,
      deliveryInstructions,
      downloadUrl,
      cancelReason,
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (error: any) {
    console.error("[Orders PATCH Error]:", error);
    return NextResponse.json({ error: error?.message || "Failed to update order" }, { status: 500 });
  }
}
