import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadLiveCartState } from "@/lib/growth/live-cart";
import { liveKey, RECOVERY_CART_COOKIE } from "@/lib/growth/abandoned-checkout-core";

export const dynamic = "force-dynamic";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const RENEWAL_COOKIE = "aihaat_renewal_token";
const secure = () => process.env.NODE_ENV === "production";

/**
 * One-click renewal. Re-prices the same product and variant from live data (never the old order
 * price), then hands the cart to the existing recovery-cart hydrator. No PII in the URL.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const base = (path: string) => NextResponse.redirect(new URL(path, req.url));

  if (!TOKEN_PATTERN.test(token)) return base("/checkout?renewal=invalid");

  try {
    const sub = await prisma.orderSubscription.findUnique({ where: { renewalToken: token } });
    if (!sub || sub.status === "cancelled") return base("/checkout?renewal=invalid");
    if (sub.status === "renewed") return base("/checkout?renewal=already_renewed");

    const product = await prisma.product.findUnique({ where: { id: sub.productId }, select: { slug: true } });
    if (!product) return base("/?renewal=unavailable");

    const unavailable = () => base(`/product/${encodeURIComponent(product.slug)}?renewal=unavailable`);

    const live = await loadLiveCartState([{ productId: sub.productId, variantId: sub.variantId }]);
    const state = live.get(liveKey(sub.productId, sub.variantId));
    if (!state || !state.available || !(state.unitPriceBdt > 0)) return unavailable();

    const res = base("/checkout?renewal=1");
    const cookieOpts = { httpOnly: true, sameSite: "lax" as const, path: "/", secure: secure() };
    res.cookies.set(
      RECOVERY_CART_COOKIE,
      JSON.stringify([{ productId: sub.productId, variantId: sub.variantId, quantity: 1 }]),
      { ...cookieOpts, maxAge: 15 * 60 }
    );
    res.cookies.set(RENEWAL_COOKIE, sub.renewalToken, { ...cookieOpts, maxAge: 24 * 60 * 60 });
    return res;
  } catch {
    return base("/checkout?renewal=invalid");
  }
}
