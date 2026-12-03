"use client";

import React from "react";
import { Hero } from "@/components/home/Hero";
import { ProductSection } from "@/components/home/ProductSection";
import { HomeShelfChips } from "@/components/home/HomeShelfChips";
import { HowToOrder } from "@/components/home/HowToOrder";
import { Partners } from "@/components/home/Partners";
import { HOMEPAGE_SECTIONS } from "@/data/products";
import { useProducts } from "@/context/ProductsContext";
import { RecentPurchasePopup } from "@/components/cro/RecentPurchasePopup";
import { filterProductsByCategory } from "@/lib/commerce/category-filter";
import type { Product } from "@/types";
import { useLiveProducts } from "@/hooks/useLivePriceStock";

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

  return (
    <div className="w-full bg-white">
      {/* 1. HOMEPAGE HERO */}
      <Hero initialProducts={activeProducts} />

      {/* 2. HOMEPAGE PRODUCT SECTIONS */}
      <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto py-8 sm:py-10 space-y-6 sm:space-y-8">
        <HomeShelfChips />

        {HOMEPAGE_SECTIONS.map((section) => {
          const sectionProducts = filterProductsByCategory(activeProducts, section.categoryKey);
          if (!sectionProducts || sectionProducts.length === 0) return null;
          return (
            <ProductSection
              key={section.id}
              id={section.id}
              title={section.title}
              categoryKey={section.categoryKey}
              products={sectionProducts}
            />
          );
        })}
      </div>

      {/* 3. HOMEPAGE HOW TO ORDER SECTION */}
      <HowToOrder />

      {/* 4. PARTNERS SECTION */}
      <Partners />

      {/* 5. HOMEPAGE-ONLY SOCIAL PROOF LIVE RECENT SALES POPUP */}
      <RecentPurchasePopup />
    </div>
  );
}
