import { NextRequest, NextResponse } from "next/server";
import { getAllProducts } from "@/lib/products-db";
import type { LivePriceStockEntry } from "@/lib/commerce/live-price-stock";

// Live price and stock for storefront polling. Never cached anywhere.
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" };
const MAX_IDS = 200;

export async function GET(req: NextRequest) {
  try {
    const idsParam = new URL(req.url).searchParams.get("ids");
    const wanted = idsParam
      ? new Set(idsParam.split(",").map((id) => id.trim()).filter(Boolean).slice(0, MAX_IDS))
      : null;

    // Same loader the pages render from, so stock rules (digital stock, providers) match exactly.
    const products = await getAllProducts();

    const items: LivePriceStockEntry[] = [];
    for (const p of products || []) {
      if (wanted && !wanted.has(p.id)) continue;
      items.push({
        id: p.id,
        minPriceBDT: p.minPriceBDT,
        maxPriceBDT: p.maxPriceBDT,
        regularPriceBDT: p.regularPriceBDT ?? null,
        salePriceBDT: p.salePriceBDT ?? null,
        inStock: p.inStock !== false,
        stockCount: p.stockCount ?? null,
        variations: (p.variations || []).map((v) => ({
          id: v.id,
          priceBDT: v.priceBDT,
          regularPriceBDT: v.regularPriceBDT ?? null,
          salePriceBDT: v.salePriceBDT ?? null,
          inStock: v.inStock !== false,
          stockCount: v.stockCount ?? null,
        })),
      });
    }

    return NextResponse.json(
      { success: true, serverTime: new Date().toISOString(), items },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error("[live price/stock]", error);
    return NextResponse.json({ success: false, items: [] }, { status: 500, headers: NO_STORE });
  }
}
