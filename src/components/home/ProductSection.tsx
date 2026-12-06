"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { Product } from "@/types";
import { ProductCard } from "@/components/ProductCard";
import { ChevronRight, ArrowRight } from "@/components/animated-icons/lucide";
import { trackViewItemList } from "@/lib/analytics/client";
import { sanitizeItem } from "@/lib/analytics/sanitize";
import { categoryPath } from "@/lib/seo/categories";
import { useLanguage } from "@/context/LanguageContext";

const HOME_SECTION_CARD_LIMIT = 12;

/** Matches ProductCard's out-of-stock rule (product flag or its default plan). */
const isCardOutOfStock = (p: Product) => p.inStock === false || p.variations?.[0]?.inStock === false;

/** Buyable products first; Array.prototype.sort is stable, so curated order is kept within each group. */
const inStockFirst = (list: Product[]) =>
  [...list].sort((a, b) => Number(isCardOutOfStock(a)) - Number(isCardOutOfStock(b)));

interface ProductSectionProps {
  id?: string;
  title: string;
  categoryKey: string;
  products: Product[];
  viewAllLink?: string;
}

export function ProductSection({
  id,
  title,
  categoryKey,
  products,
  viewAllLink,
}: ProductSectionProps) {
  const { language } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const orderedProducts = React.useMemo(() => inStockFirst(products || []), [products]);
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!products || products.length === 0) return;
    if (trackedRef.current || !sectionRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !trackedRef.current) {
          trackedRef.current = true;
          try {
            const analyticsItems = orderedProducts.slice(0, HOME_SECTION_CARD_LIMIT).map((p, i) => sanitizeItem({
              id: p.id, name: p.name, category: p.category,
              price: p.minPriceBDT, quantity: 1, index: i,
              listId: `home_${categoryKey}`, listName: title,
            }));
            trackViewItemList(`home_${categoryKey}`, title, analyticsItems);
          } catch {}
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [products, orderedProducts, categoryKey, title]);

  if (!products || products.length === 0) return null;
  const seeAllHref = viewAllLink || categoryPath(categoryKey);

  return (
    // content-visibility lets the browser skip style/layout/paint for shelves that are
    // still off screen; contain-intrinsic-size reserves their height so nothing shifts.
    <section ref={sectionRef} id={id} className="py-3.5 sm:py-5 [content-visibility:auto] [contain-intrinsic-size:auto_560px]">
      {/* SECTION HEADING STYLE */}
      <div className="flex items-center gap-2.5 mb-3.5 sm:mb-4">
        {/* Thin vertical orange accent line */}
        <span className="w-1 h-4 sm:h-5 bg-[#FC5C03] rounded-full shrink-0" />

        {/* Dark heading text (~17px - 19px) */}
        <h2 className="text-[16px] sm:text-[18px] font-bold text-[#1A1D26] tracking-tight shrink-0">
          {title}
        </h2>

        {/* Thin horizontal divider extending after title */}
        <div className="flex-1 h-[1px] bg-[#E8E8EE]" />

        {/* See All Link */}
        <Link
          href={seeAllHref}
          className="-my-2 -mr-2 min-h-[44px] px-2 text-xs font-semibold text-[#7A8190] hover:text-[#FC5C03] active:text-[#FC5C03] flex items-center gap-0.5 shrink-0 transition-colors"
        >
          <span>{language === "bn" ? "সবগুলো" : "See All"}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Phones: edge-to-edge swipeable shelf (keeps the page short, app-like).
          md+: responsive grid — 3 col (~768px), 4 (~1024px), 5 (~1280px), 6 (>=1440px). */}
      <div
        role="list"
        className="shelf-scroller no-scrollbar -mx-3 flex gap-2.5 overflow-x-auto scroll-px-3 px-3 pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-3.5 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4 lg:gap-4 xl:grid-cols-5 2xl:grid-cols-6"
      >
        {/* Cap rendered cards per section for mobile speed; "See All" links to the full catalog. */}
        {orderedProducts.slice(0, HOME_SECTION_CARD_LIMIT).map((product) => (
          <div key={product.id} role="listitem" className="w-[46%] min-[420px]:w-[40%] sm:w-[31%] shrink-0 md:w-auto">
            <ProductCard product={product} />
          </div>
        ))}
        {products.length > 2 && (
          <div role="listitem" className="w-[38%] min-[420px]:w-[32%] sm:w-[24%] shrink-0 md:hidden">
            <Link
              href={seeAllHref}
              className="flex h-full min-h-[200px] flex-col items-center justify-center gap-3 rounded-[22px] border border-dashed border-[#FC5C03]/35 bg-[#FFF9F5] px-3 text-center active:bg-[#FFF2E8]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#FC5C03] shadow-card">
                <ArrowRight className="h-5 w-5" />
              </span>
              <span className="text-[13px] font-bold text-[#1A1D26]">
                {language === "bn" ? "সবগুলো দেখুন" : "See all"}
              </span>
              <span className="text-[11px] font-medium text-[#7A8190]">
                {products.length} {language === "bn" ? "টি প্রোডাক্ট" : "products"}
              </span>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
