import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { ShieldCheck, Lock, ArrowLeft } from "@/components/animated-icons/lucide";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/privacy`;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy and data protection policy for AI Haat digital commerce platform in Bangladesh. 100% encrypted and secure.",
  // The full legal document is the primary version; this page stays for visitors and old links.
  alternates: {
    canonical: `${SITE_URL}/legal/privacy-policy`,
  },
  openGraph: {
    title: "Privacy Policy | AI Haat",
    description: "Privacy and data protection policy for AI Haat digital commerce platform.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "AI Haat Privacy Policy" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy | AI Haat",
    description: "Privacy and data protection policy for AI Haat digital commerce platform.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function PrivacyPage() {
  const schema = buildWebPageJsonLd({
    name: "Privacy Policy — AI Haat",
    url: canonicalUrl,
    description: "Privacy and data protection policy for AI Haat digital commerce platform.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Privacy Policy", url: canonicalUrl },
    ],
  });

  return (
    <div className="w-full bg-white py-10 sm:py-16 min-h-[75vh]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <div className="max-w-4xl w-[calc(100%-24px)] md:w-[calc(100%-40px)] mx-auto space-y-8">
        
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#FC5C03] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>হোমপেইজে ফিরে যান</span>
        </Link>

        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-bold uppercase tracking-wider mb-2">
            <Lock className="w-3.5 h-3.5" />
            <span>গোপনীয়তা সুরক্ষা</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">গোপনীয়তা নীতিমালা</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">সর্বশেষ আপডেট: আগস্ট ২০২৬</p>
        </div>

        <div className="prose prose-slate max-w-none text-sm text-slate-700 space-y-6 leading-relaxed">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">১. সংগৃহীত তথ্যাবলী</h2>
            <p>
              অর্ডার প্রসেসিং ও অ্যাকাউন্ট নিরাপত্তার জন্য আমরা গ্রাহকের নাম, ইমেইল অ্যাড্রেস, ফোন নম্বর এবং পেমেন্ট ট্রানজেকশন রেফারেন্স সংগ্রহ করি। আমরা কোনো ব্যাংক কার্ডের সংবেদনশীল পিন বা সিভিভি আমাদের সার্ভারে সংরক্ষণ করি না।
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">২. তথ্যের নিরাপত্তা ও এনক্রিপশন</h2>
            <p>
              AI Haat-এ গ্রাহকদের পাসওয়ার্ড এবং ডিজিটাল লাইসেন্স কি-সমূহ ইন্ডাস্ট্রি-স্ট্যান্ডার্ড <b>AES-256-GCM</b> এনক্রিপশন অ্যালগরিদম দ্বারা সুরক্ষিত থাকে। টু-ফ্যাক্টর অথেনটিকেশন (TOTP MFA) এর মাধ্যমে প্রতিটি একাউন্টের সর্বোচ্চ নিরাপত্তা নিশ্চিত করা হয়।
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">৩. তৃতীয় পক্ষের সাথে তথ্য শেয়ারিং</h2>
            <p>
              পেমেন্ট যাচাই ও ট্রানজেকশনাল ইমেইলের জন্য অনুমোদিত সেবা প্রদানকারীর সঙ্গে প্রয়োজনীয় তথ্য শেয়ার করা হয়। বিজ্ঞাপনের অনুমতি দিলে Meta Pixel ও Conversions API পণ্যের সঙ্গে ইন্টারঅ্যাকশন এবং যাচাইকৃত কেনাকাটা পরিমাপ করতে পারে। এ জন্য ব্রাউজারের ধরন ও Meta cookie identifiers ব্যবহার হতে পারে। Advanced matching চালু থাকলে হ্যাশ করা ইমেইল, ফোন এবং অ্যাকাউন্ট আইডিও ব্যবহার হতে পারে।
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">৪. কুকিজ ও সেশন ডাটা</h2>
            <p>
              লগইনের জন্য সেশন কুকি এবং কার্টের জন্য ব্রাউজার স্টোরেজ ব্যবহার করা হয়। পেজের Cookie preferences থেকে ঐচ্ছিক analytics ও বিজ্ঞাপন আলাদাভাবে চালু বা বন্ধ করা যায়। আপনার সিদ্ধান্ত ৯০ দিন সংরক্ষিত থাকে এবং কেনাকাটার জন্য ঐচ্ছিক কুকি প্রয়োজন হয় না।
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">৫. আপনার অধিকার</h2>
            <p>
              যেকোনো সময় আপনি আপনার ড্যাশবোর্ড থেকে আপনার একাউন্টের তথ্য দেখতে ও পরিবর্তন করতে পারবেন অথবা একাউন্ট মুছে ফেলার অনুরোধ করতে পারবেন।
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
