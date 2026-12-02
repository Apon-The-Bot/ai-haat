"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Shield, Zap, Headphones } from "@/components/animated-icons/lucide";
import { Logo } from "@/components/Logo";
import { SafeImage } from "@/components/SafeImage";
import { useProducts } from "@/context/ProductsContext";
import { useCurrency } from "@/context/CurrencyContext";
import { selectFeaturedProducts } from "@/lib/commerce/category-filter";
import type { Product } from "@/types";

export function Hero({ initialProducts }: { initialProducts?: Product[] }) {
  const { products, isLoading } = useProducts();
  const { formatPrice } = useCurrency();
  const sourceProducts =
    !isLoading && products.length > 0
      ? products
      : initialProducts && initialProducts.length > 0
      ? initialProducts
      : products;
  const featuredProducts = selectFeaturedProducts(sourceProducts).slice(0, 6);

  return (
    <section className="relative w-full bg-gradient-to-b from-white via-[#FFF9F5]/70 to-[#FFF2E8]/30 border-b border-[#E8E8EE] overflow-hidden">
      
      <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto py-8 sm:py-12 lg:py-16">
        
        {/* Two-Column on Desktop & Tablet, Single-Column on Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* LEFT HERO AREA (7 Cols) */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5 text-left">
            
            {/* Top-Left AI Haat Logo */}
            <div className="inline-block">
              <Logo size="lg" showSubtitle={true} />
            </div>

            {/* Headline with clean block lines and proper Bengali line-height */}
            <div>
              <h1 className="text-[28px] sm:text-[34px] md:text-4xl lg:text-[44px] xl:text-[48px] font-black text-[#1A1D26] tracking-tight space-y-2 sm:space-y-2.5">
                <span className="block leading-[1.35] sm:leading-[1.4]">
                  তোমার কাজের <span className="text-[#FC5C03]">ডিজিটাল আপগ্রেড</span>
                </span>
                <span className="block text-[#1A1D26] leading-[1.35] sm:leading-[1.4] pt-0.5 sm:pt-1">
                  এক জায়গায়, সহজে
                </span>
              </h1>
              <span className="w-16 sm:w-20 h-1.5 bg-[#FC5C03] rounded-full mt-3.5 sm:mt-4 block" />
            </div>

            {/* Supporting Text */}
            <p className="text-[13px] sm:text-sm text-[#4B5563] max-w-xl leading-relaxed pt-1">
              AI tools, software subscriptions, VPN আর দরকারি digital products—তোমার কাজ, শেখা ও create করার জন্য যা লাগে, তা এক জায়গায় খুঁজে নাও।
            </p>

            {/* CTA Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-sm font-bold rounded-xl shadow-sm hover:shadow-md transition-all min-h-touch touch-action-manipulation"
              >
                <span>টুল খুঁজে নিন</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/order-tracking"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-white text-[#1A1D26] hover:text-[#FC5C03] border border-[#E8E8EE] hover:border-[#FC5C03]/40 text-sm font-bold rounded-xl shadow-2xs transition-all min-h-touch"
              >
                <span>অর্ডার ট্র্যাকিং</span>
              </Link>
            </div>

            {/* Micro Feature Chips */}
            <div className="pt-2 sm:pt-3 flex flex-wrap items-center gap-2 text-[10.5px] sm:text-[11px] font-semibold text-[#7A8190]">
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8E8EE] shadow-2xs">
                <Zap className="w-3.5 h-3.5 text-[#FC5C03]" />
                <span>ডিজিটাল ডেলিভারি</span>
              </div>
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8E8EE] shadow-2xs">
                <Shield className="w-3.5 h-3.5 text-[#FC5C03]" />
                <span>স্বচ্ছ পলিসি</span>
              </div>
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-lg border border-[#E8E8EE] shadow-2xs">
                <Headphones className="w-3.5 h-3.5 text-[#FC5C03]" />
                <span>মানুষের সহায়তা</span>
              </div>
            </div>

          </div>

          {/* RIGHT HERO AREA (5 Cols: Horizontal scroll on mobile, 3x2 grid on desktop) */}
          <div className="lg:col-span-5">
            <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-3 p-3.5 bg-white/80 backdrop-blur-xs rounded-2xl border border-[#E8E8EE] shadow-sm overflow-x-auto no-scrollbar snap-x snap-mandatory lg:overflow-visible">
              {featuredProducts.map((prod) => (
                <Link
                  key={prod.id}
                  href={`/product/${prod.slug}`}
                  className="group flex flex-col items-center justify-center p-3 sm:p-4 bg-white rounded-xl border border-[#E8E8EE] hover:border-[#FC5C03] hover:shadow-cardHover transition-all text-center min-w-[110px] sm:min-w-[120px] lg:min-w-0 shrink-0 lg:shrink snap-center"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 relative rounded-xl overflow-hidden mb-2.5 shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                    <SafeImage
                      src={prod.image}
                      alt={prod.name}
                      aspectRatio="1/1"
                      objectFit="contain"
                      sizes="56px"
                    />
                  </div>
                  <h4 className="text-[11.5px] sm:text-xs font-bold text-[#1A1D26] group-hover:text-[#FC5C03] transition-colors truncate w-full">
                    {prod.name.split("(")[0].trim()}
                  </h4>
                  <span className="text-[9.5px] text-[#7A8190] truncate w-full mt-0.5">
                    {formatPrice(prod.minPriceBDT)} থেকে
                  </span>
                </Link>
              ))}
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
