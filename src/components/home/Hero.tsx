"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Shield, Zap, Headphones } from "@/components/animated-icons/lucide";
import { Logo } from "@/components/Logo";

/**
 * Homepage hero. The text and buttons need no data, so they render immediately;
 * the featured strip is passed in as a slot so it can stream in on its own and
 * never holds back the hero's first paint (mobile LCP).
 */
export function Hero({ featured }: { featured: React.ReactNode }) {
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
            {featured}
          </div>

        </div>

      </div>
    </section>
  );
}
