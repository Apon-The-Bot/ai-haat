"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useProducts } from "@/context/ProductsContext";
import { useLanguage } from "@/context/LanguageContext";
import { formatPrice } from "@/utils/currency";
import { Product } from "@/types";

/** Shows up to 3 in-stock products from the same category when this product is sold out. */
export function OutOfStockAlternatives({ product }: { product: Product }) {
  const { products } = useProducts({ load: true });
  const { language } = useLanguage();
  const isBn = language === "bn";

  const alternatives = useMemo(
    () =>
      products
        .filter((p) => p.id !== product.id && p.category === product.category && p.inStock !== false)
        .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
        .slice(0, 3),
    [products, product.id, product.category]
  );

  if (alternatives.length === 0) return null;

  return (
    <section aria-labelledby="oos-alt-heading" className="pt-3 space-y-2">
      <h3 id="oos-alt-heading" className="text-sm font-bold text-[#1A1D26]">
        {isBn ? "একই ক্যাটাগরির ইন-স্টক বিকল্প" : "In-stock alternatives in this category"}
      </h3>
      <ul className="grid gap-2 sm:grid-cols-3">
        {alternatives.map((alt) => (
          <li key={alt.id}>
            <Link
              href={`/product/${alt.slug}`}
              className="block rounded-xl border border-[#E8E8EE] bg-white p-3 text-xs transition-colors hover:border-[#FC5C03]"
            >
              <span className="block font-semibold text-[#1A1D26] line-clamp-2">{alt.name}</span>
              <span className="mt-1 block font-bold text-[#FC5C03]">{formatPrice(alt.minPriceBDT)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
