"use client";

import React from "react";
import { HelpCircle, CheckCircle2 } from "@/components/animated-icons/lucide";
import type { Product } from "@/types";

export interface ProductFaqItem {
  q: string;
  a: string;
}

export const DEFAULT_PRODUCT_FAQS: ProductFaqItem[] = [
  {
    q: "অর্ডার করার পর ডেলিভারি পেতে কতক্ষণ সময় লাগে?",
    a: "পেমেন্ট ভেরিফিকেশনের পর মাত্র ৫ থেকে ১৫ মিনিটের মধ্যে আপনার ইমেইল, ড্যাশবোর্ড ডিজিটাল ভল্ট এবং হোয়াটসঅ্যাপে অফিসিয়াল এক্টিভেশন ডিটেইলস বা ইনভাইটেশন পাঠিয়ে দেওয়া হয়।",
  },
  {
    q: "এটি কি ১০০% আসল এবং অফিশিয়াল লাইসেন্স?",
    a: "হ্যাঁ, AI Haat থেকে প্রদত্ত প্রতিটি টুলস, সফটওয়্যার কি এবং প্রিমিয়াম সাবস্ক্রিপশন সম্পূর্ণ জেনুইন ও অফিশিয়াল। কোনো ধরনের থার্ড-পার্টি পাইরেসি বা ক্র্যাক সফটওয়্যার নেই।",
  },
  {
    q: "সাবস্ক্রিপশনের মেয়াদ চলাকালীন কোনো সমস্যা হলে কি ওয়ারেন্টি পাবো?",
    a: "অবশ্যই! প্রোডাক্টের প্যাকেজে উল্লিখিত মেয়াদ ও শর্ত অনুযায়ী ১০০% রিপ্লেসমেন্ট ওয়ারেন্টি প্রযোজ্য। যেকোনো টেকনিক্যাল সমস্যায় আমাদের ডেডিকেটেড সাপোর্ট টিম দ্রুত সমাধান দেয়।",
  },
  {
    q: "কীভাবে পেমেন্ট সম্পন্ন করতে হবে?",
    a: "আপনি বিকাশ, নগদ, রকেট, EPS পেমেন্ট গেটওয়ে অথবা AI Haat ওয়ালেট ব্যালেন্স ব্যবহার করে সরাসরি বাংলাদেশি টাকায় (BDT) নিরাপদে পেমেন্ট করতে পারবেন।",
  },
  {
    q: "এটি কি আমার পার্সোনাল ইমেইলে এক্টিভ হবে নাকি রেডি অ্যাকাউন্ট?",
    a: "আপনার নির্বাচিত ভ্যারিয়েন্ট অনুযায়ী—'Own Account / Coupon Link' হলে নিজের ইমেইলে অ্যাক্টিভ হবে, আর 'Ready Account' হলে ইমেইল-পাসওয়ার্ডসহ ভেরিফাইড অ্যাকাউন্ট পাবেন।",
  },
];

export function resolveProductFaqs(
  customFaqs?: Array<{ question: string; answer: string }>
): ProductFaqItem[] {
  if (!Array.isArray(customFaqs) || customFaqs.length === 0) {
    return DEFAULT_PRODUCT_FAQS;
  }
  const normalized = customFaqs
    .map((item) => ({ q: item.question?.trim() || "", a: item.answer?.trim() || "" }))
    .filter((item) => item.q && item.a);
  return normalized.length > 0 ? normalized : DEFAULT_PRODUCT_FAQS;
}

interface ProductAeoSectionProps {
  product: Product;
  faqs: ProductFaqItem[];
  language: "bn" | "en";
}

/**
 * Renders structured specifications and visible Q&A answers in the DOM
 * so search crawlers and AI answer engines (AEO/GEO) align with FAQPage JSON-LD.
 */
export function ProductAeoSection({ product, faqs, language }: ProductAeoSectionProps) {
  const specEntries = product.specifications
    ? Object.entries(product.specifications).filter(([, v]) => Boolean(v && String(v).trim()))
    : [];

  return (
    <section
      aria-label="Quick Specifications and Frequently Asked Questions"
      className="mt-8 bg-white rounded-3xl border border-[#E8E8EE] p-6 sm:p-8 shadow-sm space-y-6"
    >
      <div>
        <h2 className="text-base sm:text-xl font-black text-[#1A1D26]">
          {language === "bn"
            ? `${product.name} — সংক্ষিপ্ত তথ্য ও গুরুত্বপূর্ণ প্রশ্নোত্তর`
            : `${product.name} — Quick Specs & Buyer Guide (BDT)`}
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-[#5B6373] leading-relaxed">
          {product.shortDesc}
        </p>
      </div>

      {specEntries.length > 0 && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {specEntries.map(([label, value]) => (
            <div
              key={label}
              className="rounded-2xl border border-[#ECECF2] bg-[#FAFAFC] px-4 py-3"
            >
              <dt className="text-[11px] font-bold uppercase tracking-wide text-[#7A8190]">
                {label}
              </dt>
              <dd className="mt-0.5 text-xs sm:text-sm font-bold text-[#1A1D26] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FC5C03] shrink-0" />
                <span>{value}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="space-y-2.5 pt-2 border-t border-[#F0F0F5]">
        <h3 className="text-sm sm:text-base font-black text-[#1A1D26]">
          {language === "bn" ? "সবচেয়ে বেশি জিজ্ঞাসিত প্রশ্নোত্তর (AEO FAQ)" : "Frequently Asked Buyer Questions"}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {faqs.map((faq, idx) => (
            <article
              key={`${faq.q}-${idx}`}
              className="rounded-2xl border border-[#ECECF2] bg-[#FAFAFC]/70 p-4"
            >
              <h4 className="text-xs sm:text-sm font-black text-[#1A1D26] flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-[#FC5C03] shrink-0 mt-0.5" />
                <span>{faq.q}</span>
              </h4>
              <p className="mt-1.5 text-xs sm:text-[13px] text-[#4B5563] leading-relaxed">
                {faq.a}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
