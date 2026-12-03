import React from "react";
import Link from "next/link";
import { SafeImage } from "@/components/SafeImage";
import { ShoppingBag, ChevronRight, BookOpen } from "@/components/animated-icons/lucide";
import type { Product } from "@/types";
import type { MarkdownHeadingItem } from "@/lib/blog/blog-seo";

export function BlogTableOfContents({ items }: { items: MarkdownHeadingItem[] }) {
  if (!items || items.length < 3) return null;

  return (
    <nav
      aria-label="Table of contents"
      className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5 space-y-2.5"
    >
      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-700">
        <BookOpen className="w-4 h-4 text-[#FC5C03]" />
        <span>এই আর্টিকেলে যা থাকছে (সূচিপত্র)</span>
      </div>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 list-decimal list-inside text-xs sm:text-sm text-slate-700">
        {items.map((item) => (
          <li key={item.id} className="truncate">
            <a
              href={`#${item.id}`}
              className="font-semibold text-slate-700 hover:text-[#FC5C03] transition-colors"
            >
              {item.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function BlogMentionedProducts({ products }: { products: Product[] }) {
  if (!products || products.length === 0) return null;

  return (
    <section
      aria-label="Featured Products in This Guide"
      className="rounded-3xl border border-[#FFE5D1] bg-gradient-to-br from-[#FFF9F5] to-white p-5 sm:p-6 space-y-4 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#FC5C03]">
            আলোচিত অফিশিয়াল প্যাকেজসমূহ
          </span>
          <h3 className="text-base sm:text-lg font-black text-[#1A1D26]">
            এই গাইডে উল্লেখিত প্রোডাক্টসমূহ (bKash ও Nagad-এ কিনুন)
          </h3>
        </div>
        <Link
          href="/compare"
          className="hidden sm:inline-flex items-center gap-1 text-xs font-bold text-[#FC5C03] hover:underline"
        >
          <span>দাম তুলনা করুন</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {products.map((p) => {
          const inStock = p.inStock !== false;
          return (
            <Link
              key={p.slug}
              href={`/product/${encodeURIComponent(p.slug)}`}
              className="group flex items-center gap-3 rounded-2xl border border-[#ECECF2] bg-white p-3 hover:border-[#FC5C03]/50 hover:shadow-sm transition-all"
            >
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 shrink-0">
                <SafeImage
                  src={p.image}
                  alt={p.name}
                  aspectRatio="1/1"
                  objectFit="cover"
                  sizes="56px"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400 truncate">
                  {p.category}
                </p>
                <h4 className="text-xs sm:text-sm font-extrabold text-[#1A1D26] group-hover:text-[#FC5C03] truncate transition-colors">
                  {p.name}
                </h4>
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-xs font-black text-[#FC5C03]">
                    ৳{p.minPriceBDT} থেকে
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      inStock
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    {inStock ? "In Stock" : "Restocking"}
                  </span>
                </div>
              </div>
              <ShoppingBag className="w-4 h-4 text-slate-300 group-hover:text-[#FC5C03] shrink-0 transition-colors" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
