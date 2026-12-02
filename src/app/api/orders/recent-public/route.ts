import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function maskCustomerName(rawName?: string | null): string {
  const parts = (rawName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Customer";
  if (parts.length === 1) return parts[0].slice(0, 12);
  const lastInitial = parts[parts.length - 1].charAt(0).toUpperCase();
  return `${parts[0].slice(0, 12)} ${lastInitial}.`;
}

function formatRelativeTime(createdAt: Date): { en: string; bn: string } {
  const diffMins = Math.max(1, Math.floor((Date.now() - createdAt.getTime()) / 60_000));
  if (diffMins < 60) {
    return { en: `${diffMins} mins ago`, bn: `${diffMins} মিনিট আগে` };
  }
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) {
    return { en: `${diffHours} hours ago`, bn: `${diffHours} ঘণ্টা আগে` };
  }
  const diffDays = Math.floor(diffHours / 24);
  return { en: `${diffDays} days ago`, bn: `${diffDays} দিন আগে` };
}

export async function GET() {
  try {
    const orders = await prisma.order.findMany({
      where: {
        paymentStatus: "VERIFIED",
        orderNumber: { not: { startsWith: "TEST-" } },
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        customerName: true,
        createdAt: true,
        items: {
          take: 1,
          select: {
            productId: true,
            productName: true,
            priceBDT: true,
          },
        },
      },
    });

    const candidateIds = orders
      .map((o) => o.items[0]?.productId)
      .filter((id): id is string => typeof id === "string" && !id.startsWith("test-"));

    const activeProducts = candidateIds.length
      ? await prisma.product.findMany({
          where: {
            OR: [{ id: { in: candidateIds } }, { slug: { in: candidateIds } }],
            status: "ACTIVE",
            visibility: "PUBLIC",
            slug: { not: { startsWith: "test-" } },
          },
          select: { id: true, slug: true, name: true, image: true, minPriceBDT: true },
        })
      : [];

    const byKey = new Map<string, (typeof activeProducts)[number]>();
    for (const prod of activeProducts) {
      byKey.set(prod.id, prod);
      byKey.set(prod.slug, prod);
    }

    const notifications = orders.flatMap((order) => {
      const item = order.items[0];
      if (!item?.productId) return [];
      const prod = byKey.get(item.productId);
      if (!prod) return [];
      const rel = formatRelativeTime(order.createdAt);
      return [
        {
          id: order.id,
          customerName: maskCustomerName(order.customerName),
          city: "Bangladesh",
          productName: prod.name,
          slug: prod.slug,
          image: prod.image,
          timeAgoEn: rel.en,
          timeAgoBn: rel.bn,
          priceBDT: item.priceBDT || prod.minPriceBDT,
        },
      ];
    });

    return NextResponse.json(
      { success: true, notifications: notifications.slice(0, 12) },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" } }
    );
  } catch {
    return NextResponse.json({ success: false, notifications: [] });
  }
}
