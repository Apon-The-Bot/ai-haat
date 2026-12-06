import React from "react";
import type { Metadata } from "next";
import { ShopClient } from "@/components/shop/ShopClient";
import { SITE_URL } from "@/lib/seo";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { resolveCardPricing } from "@/components/product/cardFormatting";
import { toShopProducts } from "@/lib/commerce/card-product";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "আজকের অফার ও ডিসকাউন্ট | AI Haat",
  description: "AI Haat-এর আজকের অফার: ChatGPT Plus, Canva, VPN ও আরো ডিজিটাল প্রোডাক্টে সীমিত সময়ের ছাড়।",
  alternates: { canonical: `${SITE_URL}/deals` },
  robots: { index: false, follow: true },
};

/** Products whose current price is below a higher regular price. */
function isOnDeal(product: Parameters<typeof resolveCardPricing>[0]) {
  const { currentPrice, origPrice } = resolveCardPricing(product, product.variations?.[0]);
  return origPrice > currentPrice;
}

export default async function DealsPage() {
  const { products } = await loadSeoCatalogSnapshot();
  const deals = products.filter((p) => p.inStock !== false && isOnDeal(p));
  return (
    <ShopClient
      initialProducts={toShopProducts(deals)}
      heading="আজকের অফার"
      intro="সীমিত সময়ের ছাড়ের প্রোডাক্টগুলো এক জায়গায়। স্টক শেষ হওয়ার আগে কিনে নিন।"
    />
  );
}
