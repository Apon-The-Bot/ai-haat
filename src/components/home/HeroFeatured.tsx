"use client";

import React from "react";
import Link from "next/link";
import { SafeImage } from "@/components/SafeImage";
import { useCurrency } from "@/context/CurrencyContext";
import { useLiveProducts } from "@/hooks/useLivePriceStock";
import type { Product } from "@/types";

const STRIP =
  "flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-3 p-3.5 bg-white/80 backdrop-blur-xs rounded-2xl border border-[#E8E8EE] shadow-sm overflow-x-auto no-scrollbar snap-x snap-mandatory lg:overflow-visible";
const TILE =
  "group flex flex-col items-center justify-center p-3 sm:p-4 bg-white rounded-xl border border-[#E8E8EE] hover:border-[#FC5C03] hover:shadow-cardHover transition-all text-center min-w-[110px] sm:min-w-[120px] lg:min-w-0 shrink-0 lg:shrink snap-center";
const THUMB =
  "w-12 h-12 sm:w-14 sm:h-14 relative rounded-xl overflow-hidden mb-2.5 shrink-0 shadow-2xs group-hover:scale-105 transition-transform";
const NAME =
  "text-[11.5px] sm:text-xs font-bold text-[#1A1D26] group-hover:text-[#FC5C03] transition-colors truncate w-full";
const PRICE = "text-[9.5px] text-[#7A8190] truncate w-full mt-0.5";

/** The hero's featured product strip (live price overlaid). */
export function HeroFeatured({ products }: { products: Product[] }) {
  const { formatPrice } = useCurrency();
  const featured = useLiveProducts(products);

  return (
    <div className={STRIP}>
      {featured.map((prod) => (
        <Link key={prod.id} href={`/product/${prod.slug}`} className={TILE}>
          <div className={THUMB}>
            <SafeImage src={prod.image} alt={prod.name} aspectRatio="1/1" objectFit="contain" sizes="56px" />
          </div>
          <h4 className={NAME}>{prod.name.split("(")[0].trim()}</h4>
          <span className={PRICE}>{formatPrice(prod.minPriceBDT)} থেকে</span>
        </Link>
      ))}
    </div>
  );
}

/** Same box and tile sizes as the strip, shown while it streams in, so nothing shifts. */
export function HeroFeaturedSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className={STRIP} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={TILE}>
          <div className={`${THUMB} bg-[#F3F4F6]`} />
          <h4 className={NAME}>&nbsp;</h4>
          <span className={PRICE}>&nbsp;</span>
        </div>
      ))}
    </div>
  );
}
