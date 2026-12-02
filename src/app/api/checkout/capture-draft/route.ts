import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadLiveCartState } from "@/lib/growth/live-cart";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { isSameOriginMutation } from "@/lib/security/csrf";
import {
  DRAFT_TTL_MS,
  cleanText,
  generateRecoveryToken,
  liveKey,
  normalizeBdPhone,
  normalizeEmail,
  revalidateCartSnapshot,
  type CartSnapshotItem,
  type LiveProductState,
} from "@/lib/growth/abandoned-checkout";

export const dynamic = "force-dynamic";

const DRAFT_COOKIE = "aihaat_checkout_draft";
const MAX_ITEMS = 30;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

interface DraftItemInput {
  productId: string;
  variantId: string | null;
  quantity: number;
}

function parseItems(raw: unknown): DraftItemInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_ITEMS) return null;
  const out: DraftItemInput[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") return null;
    const e = entry as Record<string, unknown>;
    if (typeof e.productId !== "string" || !ID_PATTERN.test(e.productId)) return null;
    const variantId = typeof e.variantId === "string" && ID_PATTERN.test(e.variantId) ? e.variantId : null;
    const quantity = Math.trunc(Number(e.quantity)) || 1;
    out.push({ productId: e.productId, variantId, quantity: Math.min(Math.max(quantity, 1), 20) });
  }
  return out;
}

export async function POST(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const ip = getClientIp(req);
  const limit = checkRateLimit(`capture-draft:${ip}`, 60, 10 * 60 * 1000, { failOpen: true });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterMs);

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return NextResponse.json({ success: false, error: "Invalid payload" }, { status: 400 });

    const email = normalizeEmail(body.email);
    const phone = normalizeBdPhone(body.phone);
    if (!email && !phone) {
      return NextResponse.json({ success: false, error: "Email or phone required" }, { status: 400 });
    }
    const requested = parseItems(body.items);
    if (!requested) return NextResponse.json({ success: false, error: "Invalid items" }, { status: 400 });

    const live = await loadLiveCartState(requested);
    const snapshotInput: CartSnapshotItem[] = requested.map((i) => ({
      productId: i.productId,
      variantId: i.variantId,
      title: "",
      quantity: i.quantity,
      unitPriceBdt: 0,
    }));
    const { items, skipped } = revalidateCartSnapshot(snapshotInput, live);
    if (items.length === 0) {
      return NextResponse.json({ success: false, error: "No available items" }, { status: 409 });
    }

    const optOut = await prisma.marketingOptOut.findFirst({
      where: { OR: [email ? { email } : null, phone ? { phone } : null].filter(Boolean) as object[] },
      select: { id: true },
    });

    const totalBdt = Math.round(items.reduce((s, i) => s + i.unitPriceBdt * i.quantity, 0) * 100) / 100;
    const data = {
      customerName: cleanText(body.name, 191),
      customerEmail: email,
      customerPhone: phone,
      cartSnapshot: items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
        unitPriceBdt: i.unitPriceBdt,
      })),
      totalBdt,
      couponCode: cleanText(body.couponCode, 64),
      status: optOut ? "opted_out" : "active",
      expiresAt: new Date(Date.now() + DRAFT_TTL_MS),
    };

    const existingToken = req.cookies.get(DRAFT_COOKIE)?.value ?? null;
    const existing = existingToken && ID_PATTERN.test(existingToken)
      ? await prisma.abandonedCheckout.findUnique({ where: { recoveryToken: existingToken } })
      : null;
    const updatable = existing && (existing.status === "active" || existing.status === "opted_out" || existing.status === "reminded");

    let token: string;
    if (existing && updatable) {
      // Upsert: typing edits update the same draft, so no duplicate rows are created.
      token = existing.recoveryToken;
      await prisma.abandonedCheckout.update({ where: { id: existing.id }, data: { ...data, status: data.status === "active" && existing.status === "reminded" ? "reminded" : data.status } });
    } else {
      token = generateRecoveryToken();
      await prisma.abandonedCheckout.create({ data: { ...data, recoveryToken: token, sessionKey: null } });
    }

    const res = NextResponse.json({ success: true, skippedCount: skipped.length });
    res.cookies.set(DRAFT_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch {
    // Capture must never interrupt checkout.
    return NextResponse.json({ success: false, error: "Could not save draft" }, { status: 500 });
  }
}

/** Called by the checkout client after a successful order. Clears the draft cookie (httpOnly, so server-side). */
export async function DELETE(req: NextRequest) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
  }
  const res = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  res.cookies.set(DRAFT_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0, secure: process.env.NODE_ENV === "production" });
  res.cookies.set("aihaat_renewal_token", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0, secure: process.env.NODE_ENV === "production" });
  return res;
}
