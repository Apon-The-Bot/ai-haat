"use client";

import React from "react";
import { Hero } from "@/components/home/Hero";
import { ProductSection } from "@/components/home/ProductSection";
import { HowToOrder } from "@/components/home/HowToOrder";
import { HomeFaq } from "@/components/home/HomeFaq";
import { Partners } from "@/components/home/Partners";
import { HOMEPAGE_SECTIONS } from "@/data/products";
import { useProducts } from "@/context/ProductsContext";
import { RecentPurchasePopup } from "@/components/cro/RecentPurchasePopup";
import { filterProductsByCategory, selectFeaturedProducts } from "@/lib/commerce/category-filter";
import type { Product } from "@/types";
import { useLiveProducts } from "@/hooks/useLivePriceStock";

const HOME_SECTION_CARD_LIMIT = 12;

const isOutOfStock = (p: Product) => p.inStock === false || p.variations?.[0]?.inStock === false;

export function HomePageClient({ initialProducts }: { initialProducts?: Product[] }) {
  const { products, isLoading } = useProducts();
  const baseActiveProducts =
    !isLoading && products.length > 0
      ? products
      : initialProducts && initialProducts.length > 0
      ? initialProducts
      : products;
  // Live server price and stock overlaid on every home shelf (polled while the tab is visible).
  const activeProducts = useLiveProducts(baseActiveProducts);

  // Each product appears once on the home page: the hero strip first, then sections in order.
  // A product already shown above is skipped in later sections (it stays in All Products).
  const shownIds = new Set<string>(selectFeaturedProducts(activeProducts).slice(0, 6).map((p) => p.id));
  const sectionLists = HOMEPAGE_SECTIONS.map((section) => {
    const list = filterProductsByCategory(activeProducts, section.categoryKey)
      .filter((p) => !shownIds.has(p.id))
      // In-stock first, then the curated order (stable sort), then the same 12-card cap the section shows.
      .sort((a, b) => Number(isOutOfStock(a)) - Number(isOutOfStock(b)))
      .slice(0, HOME_SECTION_CARD_LIMIT);
    list.forEach((p) => shownIds.add(p.id));
    return { section, list };
  });

  return (
    <div className="w-full bg-white">
      {/* 1. HOMEPAGE HERO */}
      <Hero initialProducts={activeProducts} />

      {/* 2. HOMEPAGE PRODUCT SECTIONS */}
      <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto py-8 sm:py-10 space-y-6 sm:space-y-8">
        {sectionLists.map(({ section, list }) => {
          if (list.length === 0) return null;
          return (
            <ProductSection
              key={section.id}
              id={section.id}
              title={section.title}
              categoryKey={section.categoryKey}
              products={list}
            />
          );
        })}
      </div>

      {/* 2b. VISIBLE FAQ (also in FAQPage JSON-LD) */}
      <HomeFaq />

      {/* 3. HOMEPAGE HOW TO ORDER SECTION */}
      <HowToOrder />

      {/* 4. PARTNERS SECTION */}
      <Partners />

      {/* 5. HOMEPAGE-ONLY SOCIAL PROOF LIVE RECENT SALES POPUP */}
      <RecentPurchasePopup />
    </div>
  );
}
