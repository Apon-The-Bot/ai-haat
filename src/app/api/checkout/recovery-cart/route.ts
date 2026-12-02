import { NextRequest, NextResponse } from "next/server";
import { getProductBySlug } from "@/lib/products-db";
import { prisma } from "@/lib/prisma";
import { getGrowthSettings } from "@/lib/growth/growth-settings";
import { parseRecoveryCartCookie, RECOVERY_CART_COOKIE } from "@/lib/growth/abandoned-checkout-core";

export const dynamic = "force-dynamic";

const CLEAR_COOKIE = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 0,
  secure: process.env.NODE_ENV === "production",
};

function respond(body: Record<string, unknown>, status = 200) {
  const res = NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
  // Clear immediately so a refresh does not re-apply stale items over the user's edits.
  res.cookies.set(RECOVERY_CART_COOKIE, "", CLEAR_COOKIE);
  return res;
}

/**
 * One-shot hydration source for CartContext. Returns CartItem-shaped entries built from live
 * product data (current price and stock). Contains no customer PII.
 */
export async function GET(req: NextRequest) {
  const lines = parseRecoveryCartCookie(req.cookies.get(RECOVERY_CART_COOKIE)?.value);
  if (lines.length === 0) return respond({ items: [], skippedCount: 0, couponCode: null });

  const items: unknown[] = [];
  let skippedCount = 0;
  const stamp = Date.now();
  for (const line of lines) {
    const product = await getProductBySlug(line.productId).catch(() => null);
    const variation = product?.variations?.find((v) => v.id === line.variantId) ?? (line.variantId ? undefined : product?.variations?.[0]);
    const stillSellable = !!product && !!variation && variation.inStock !== false;
    if (!product || !variation || !stillSellable) {
      skippedCount++;
      continue;
    }
    items.push({
      id: `${product.id}-${variation.id}-${stamp}-${items.length}`,
      product,
      selectedVariation: variation,
      quantity: line.quantity,
    });
  }
  // Renewal flows also return the configured renewal coupon. Only when a live, active renewal token is present.
  let couponCode: string | null = null;
  const renewalToken = req.cookies.get("aihaat_renewal_token")?.value;
  if (renewalToken && /^[A-Za-z0-9_-]{32,64}$/.test(renewalToken)) {
    const sub = await prisma.orderSubscription.findUnique({ where: { renewalToken }, select: { status: true } }).catch(() => null);
    if (sub?.status === "active" || sub?.status === "expired") {
      couponCode = (await getGrowthSettings()).renewalCouponCode;
    }
  }
  return respond({ items, skippedCount, couponCode });
}
