import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadLiveCartState } from "@/lib/growth/live-cart";
import { revalidateCartSnapshot, type CartSnapshotItem } from "@/lib/growth/abandoned-checkout-core";

export const dynamic = "force-dynamic";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;
const RECOVERY_CART_COOKIE = "aihaat_recovery_cart";

function expiredRedirect(req: NextRequest) {
  return NextResponse.redirect(new URL("/checkout?recovery=expired", req.url));
}

/**
 * Validates a recovery token and re-prices its cart from live data.
 * Only product and variant ids and quantities leave the server, in an httpOnly cookie.
 * No email, phone or name is placed in the URL or the cookie.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!TOKEN_PATTERN.test(token)) return expiredRedirect(req);

  const checkout = await prisma.abandonedCheckout.findUnique({ where: { recoveryToken: token } });
  if (!checkout) return expiredRedirect(req);
  if (checkout.status === "recovered" || checkout.status === "expired" || checkout.status === "opted_out") {
    return expiredRedirect(req);
  }
  if (checkout.expiresAt.getTime() < Date.now()) return expiredRedirect(req);

  const snapshot = (Array.isArray(checkout.cartSnapshot) ? checkout.cartSnapshot : []) as unknown as Array<{
    productId: string;
    variantId: string | null;
    quantity: number;
    unitPriceBdt: number;
  }>;
  const requested: CartSnapshotItem[] = snapshot
    .filter((s) => s && typeof s.productId === "string")
    .map((s) => ({
      productId: s.productId,
      variantId: typeof s.variantId === "string" ? s.variantId : null,
      title: "",
      quantity: Number(s.quantity) || 1,
      unitPriceBdt: 0, // snapshot price is discarded; live price below is authoritative
    }));

  const live = await loadLiveCartState(requested);
  const { items, skipped } = revalidateCartSnapshot(requested, live);
  if (items.length === 0) return expiredRedirect(req);

  const state = skipped.length > 0 ? "partial" : "1";
  const res = NextResponse.redirect(new URL(`/checkout?recovered=${state}`, req.url));
  res.cookies.set(
    RECOVERY_CART_COOKIE,
    JSON.stringify(items.map((i) => ({ productId: i.productId, variantId: i.variantId, quantity: i.quantity }))),
    { httpOnly: true, sameSite: "lax", path: "/", maxAge: 15 * 60, secure: process.env.NODE_ENV === "production" }
  );
  return res;
}
