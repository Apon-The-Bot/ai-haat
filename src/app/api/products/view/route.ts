import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isBotOrCrawler } from "@/lib/metaUserData";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  if (isBotOrCrawler(req.headers)) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const body = await req.json().catch(() => null);
  const productId = typeof body?.productId === "string" ? body.productId.trim() : "";
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!productId && !slug) {
    return NextResponse.json({ error: "Product identifier required" }, { status: 400 });
  }

  const rlKey = `pview:${getClientIp(req)}:${productId || slug}`;
  if (!checkRateLimit(rlKey, 20, 60_000).allowed) {
    return NextResponse.json({ ok: true, rateLimited: true });
  }

  try {
    const target = await prisma.product.findFirst({
      where: {
        ...(productId ? { id: productId } : { slug }),
        status: "ACTIVE",
      },
      select: { id: true },
    });

    if (!target) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    const updated = await prisma.product.update({
      where: { id: target.id },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    });

    return NextResponse.json({ ok: true, viewCount: updated.viewCount });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
