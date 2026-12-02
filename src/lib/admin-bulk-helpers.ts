import { prisma } from "@/lib/prisma";
import { sanitizeCsvValue } from "@/lib/analytics/business-intelligence";
import { handleProviderOrderFulfillment } from "@/lib/provider-fulfillment";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";

export function exportOrdersToCsv(
  orders: Array<{
    orderNumber: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    paymentMethod: string;
    paymentStatus: string;
    deliveryStatus: string;
    totalBDT: number;
    trxId: string | null;
    createdAt: Date;
  }>
): string {
  const header = [
    "OrderNumber",
    "CustomerName",
    "CustomerEmail",
    "CustomerPhone",
    "PaymentMethod",
    "PaymentStatus",
    "DeliveryStatus",
    "TotalBDT",
    "TrxID",
    "CreatedAt",
  ].join(",");

  const rows = orders.map((o) =>
    [
      sanitizeCsvValue(o.orderNumber),
      sanitizeCsvValue(o.customerName),
      sanitizeCsvValue(o.customerEmail),
      sanitizeCsvValue(o.customerPhone),
      sanitizeCsvValue(o.paymentMethod),
      sanitizeCsvValue(o.paymentStatus),
      sanitizeCsvValue(o.deliveryStatus),
      sanitizeCsvValue(o.totalBDT),
      sanitizeCsvValue(o.trxId || "N/A"),
      sanitizeCsvValue(o.createdAt.toISOString()),
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

export async function bulkAutoFulfillOrders(
  orders: Array<{
    id: string;
    orderNumber: string;
    paymentStatus: string;
    deliveryStatus: string;
    items: Array<{ productId: string | null }>;
  }>
) {
  let processed = 0;
  let fallbackToManual = 0;
  for (const order of orders) {
    if (order.paymentStatus !== "VERIFIED" || order.deliveryStatus === "DELIVERED") {
      continue;
    }
    const productId = order.items[0]?.productId;
    if (!productId) continue;
    const res = await handleProviderOrderFulfillment({ orderId: order.id, productId });
    processed++;
    if (res.fallbackReason) fallbackToManual++;
  }
  return { processed, fallbackToManual };
}

export async function bulkAssignProductCategory(productIds: string[], category: string) {
  const cleanCategory = category.trim();
  const res = await prisma.$transaction((tx) =>
    tx.product.updateMany({
      where: { id: { in: productIds } },
      data: {
        category: cleanCategory,
        categories: JSON.stringify([cleanCategory]),
      },
    })
  );
  invalidateMetaCatalogCache();
  return { count: res.count, category: cleanCategory };
}

export async function bulkReassignStockItems(
  stockIds: string[],
  productId: string,
  variationId?: string | null
) {
  const res = await prisma.$transaction((tx) =>
    tx.digitalStock.updateMany({
      where: {
        id: { in: stockIds },
        status: { notIn: ["DELIVERED", "REPLACED"] },
      },
      data: {
        productId,
        variationId: variationId || null,
      },
    })
  );
  return { count: res.count };
}
