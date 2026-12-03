import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const WINDOW_DAYS = 7;
const MAX_ITEMS = 12;

/** Anonymised recent verified sales for the social-proof popup. No email, phone, city or order ids. */
export async function GET() {
  try {
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const orders = await prisma.order.findMany({
      where: { paymentStatus: "VERIFIED", createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: MAX_ITEMS,
      select: {
        customerName: true,
        createdAt: true,
        totalBDT: true,
        items: { take: 1, select: { productName: true, productId: true, image: true, priceBDT: true } },
      },
    });

    const productIds = orders.flatMap((o) => o.items.map((i) => i.productId).filter(Boolean) as string[]);
    const products = productIds.length
      ? await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, slug: true } })
      : [];
    const slugById = new Map(products.map((p) => [p.id, p.slug]));

    const sales = orders
      .map((o) => {
        const item = o.items[0];
        const slug = item?.productId ? slugById.get(item.productId) : undefined;
        if (!item || !slug) return null;
        const first = (o.customerName || "").trim().split(/\s+/)[0] || "Customer";
        const last = (o.customerName || "").trim().split(/\s+/).slice(1).pop();
        return {
          customerName: last ? `${first} ${last[0]}.` : first,
          productName: item.productName,
          slug,
          image: item.image || "",
          priceBDT: item.priceBDT,
          minutesAgo: Math.max(1, Math.round((Date.now() - o.createdAt.getTime()) / 60000)),
        };
      })
      .filter(Boolean);

    return NextResponse.json({ success: true, sales });
  } catch (error: any) {
    console.error("[Recent Orders Social Proof Error]:", error);
    return NextResponse.json({ success: true, sales: [] });
  }
}
