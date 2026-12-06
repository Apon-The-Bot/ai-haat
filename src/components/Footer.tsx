"use client";

import React, { useState } from "react";
import { SUPPORT_PHONE_E164, supportWhatsAppUrl } from "@/lib/contact";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mail, MapPin, MessageCircle, Phone, Send, ShieldCheck } from "@/components/animated-icons/lucide";
import { Facebook } from "lucide-react";
import { Logo } from "@/components/Logo";
import { PaymentLogo } from "@/components/PaymentLogo";
import { FooterTrustpilotBadge } from "@/components/common/FooterTrustpilotBadge";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";

const serviceLinksBn = [
  ["ডিজিটাল ওয়ালেট", "/wallet"],
  ["কাস্টম প্রোডাক্ট রিকোয়েস্ট", "/product-request"],
  ["অর্ডার ট্র্যাকিং ও ডেলিভারি", "/order-tracking"],
  ["কাস্টমার ডেলিভারি প্রুফ", "/proofs"],
  ["ব্লগ ও টিউটোরিয়াল", "/blog"],
] as const;

const serviceLinksEn = [
  ["Digital Wallet", "/wallet"],
  ["Custom Product Request", "/product-request"],
  ["Order Tracking", "/order-tracking"],
  ["Delivery Proofs", "/proofs"],
  ["Blog & Guides", "/blog"],
] as const;

const companyLinksBn = [
  ["আমাদের সম্পর্কে", "/about"],
  ["প্রাইভেসি পলিসি", "/privacy"],
  ["শর্তাবলী", "/terms"],
  ["লিগ্যাল সেন্টার", "/legal"],
  ["২৪/৭ হেল্প ও সাপোর্ট", "/dashboard/support"],
] as const;

const companyLinksEn = [
  ["About Us", "/about"],
  ["Privacy Policy", "/privacy"],
  ["Terms & Conditions", "/terms"],
  ["Legal Center", "/legal"],
  ["24/7 Help & Support", "/dashboard/support"],
] as const;

const acceptedPayments = ["bkash", "nagad", "rocket"] as const;

function FooterLinks({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return (
    <nav aria-label={title} className="space-y-1.5 sm:space-y-2.5">
      <h2 className="border-l-2 border-[#FC5C03] pl-2 text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-white">{title}</h2>
      <ul className="space-y-0.5 sm:space-y-1.5 text-[11px] sm:text-xs text-gray-400">
        {links.map(([label, href]) => <li key={href}><Link href={href} prefetch={false} className="inline-flex min-h-5 sm:min-h-6 items-center leading-tight transition-colors hover:text-[#FC5C03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC5C03] focus-visible:ring-offset-2 focus-visible:ring-offset-[#15171E]">{label}</Link></li>)}
      </ul>
    </nav>
  );
}

export function Footer() {
  const pathname = usePathname();
  const isDashboardPage = pathname?.startsWith("/dashboard");
  const [email, setEmail] = useState("");
  const { showToast } = useToast();
  const { language } = useLanguage();
  const isBn = language === "bn";
  const serviceLinks = isBn ? serviceLinksBn : serviceLinksEn;
  const companyLinks = isBn ? companyLinksBn : companyLinksEn;

  const handleSubscribe = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) return;
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        showToast("নিউজলেটার সাবস্ক্রিপশন সম্পন্ন হয়েছে!", "success");
        setEmail("");
      } else {
        showToast(data?.error || "সাবস্ক্রাইব করা যায়নি। আবার চেষ্টা করুন।", "error");
      }
    } catch {
      showToast("নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।", "error");
    }
  };

  return (
    <footer className={`border-t border-gray-800 bg-[#15171E] text-gray-300 ${isDashboardPage ? "pb-20 lg:pb-0" : ""}`} aria-label="Site footer">
      <div className="mx-auto w-[calc(100%-24px)] max-w-[1500px] sm:w-[calc(100%-32px)] md:w-[calc(100%-64px)]">
        <div className="grid grid-cols-2 gap-x-4 gap-y-4 py-4 sm:gap-7 sm:py-8 lg:grid-cols-[1.35fr_1fr_1fr_1.35fr] lg:gap-8 lg:py-9">
          <section className="col-span-2 sm:col-span-1 space-y-2 sm:space-y-3" aria-labelledby="footer-brand-heading">
            <h2 id="footer-brand-heading" className="sr-only">AI Haat contact information</h2>
            <div className="flex items-center justify-between gap-2 sm:block">
              <Logo variant="light" size="md" showSubtitle={true} />
              <div className="flex items-center gap-1.5 sm:hidden">
                <a href="https://facebook.com/aihaat" target="_blank" rel="noreferrer" aria-label="Facebook Page" className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-800 text-gray-300 transition-colors hover:bg-[#FC5C03] hover:text-white"><Facebook className="h-3.5 w-3.5" /></a>
                <a href={supportWhatsAppUrl()} target="_blank" rel="noreferrer" aria-label="WhatsApp Support" className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-800 text-gray-300 transition-colors hover:bg-[#25D366] hover:text-white"><MessageCircle className="h-3.5 w-3.5" /></a>
                <a href="mailto:support@aihaat.shop" aria-label="Email Us" className="flex h-7 w-7 items-center justify-center rounded-lg bg-gray-800 text-gray-300 transition-colors hover:bg-[#FE7113] hover:text-white"><Mail className="h-3.5 w-3.5" /></a>
              </div>
            </div>
            <p className="hidden sm:block max-w-sm text-xs leading-5 text-gray-400">
              {isBn
                ? "AI Haat-এর ডিজিটাল সাবস্ক্রিপশন ও সফটওয়্যার মার্কেটপ্লেস। ডেলিভারি, অ্যাক্সেস ও প্রতিকার পণ্যের নিজস্ব বিবরণ ও প্রযোজ্য নীতিমালা অনুযায়ী।"
                : "AI Haat digital subscriptions & software marketplace. Delivery, access, and remedies follow each product page and applicable terms."}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:block sm:space-y-1.5 sm:text-xs text-gray-300">
              {SUPPORT_PHONE_E164 && (<a href={`tel:${SUPPORT_PHONE_E164}`} className="flex min-h-5 sm:min-h-6 items-center gap-1.5 sm:gap-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC5C03]"><Phone className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#FC5C03]" />{SUPPORT_PHONE_E164} <span className="hidden sm:inline">(WhatsApp)</span></a>)}
              <a href="mailto:support@aihaat.shop" className="flex min-h-5 sm:min-h-6 items-center gap-1.5 sm:gap-2 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC5C03]"><Mail className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#FC5C03]" />support@aihaat.shop</a>
              <span className="hidden sm:flex min-h-6 items-center gap-2"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#FC5C03]" />{isBn ? "ঢাকা, বাংলাদেশ" : "Dhaka, Bangladesh"}</span>
            </div>
            <div className="hidden sm:flex items-center gap-2 pt-0.5">
              <a href="https://facebook.com/aihaat" target="_blank" rel="noreferrer" aria-label="Facebook Page" className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-800 text-gray-300 transition-colors hover:bg-[#FC5C03] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC5C03]"><Facebook className="h-4 w-4" /></a>
              <a href={supportWhatsAppUrl()} target="_blank" rel="noreferrer" aria-label="WhatsApp Support" className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-800 text-gray-300 transition-colors hover:bg-[#25D366] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"><MessageCircle className="h-4 w-4" /></a>
              <a href="mailto:support@aihaat.shop" aria-label="Email Us" className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-800 text-gray-300 transition-colors hover:bg-[#FE7113] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC5C03]"><Mail className="h-4 w-4" /></a>
            </div>
          </section>

          <FooterLinks title={isBn ? "সার্ভিস ও ফিচার" : "Services"} links={serviceLinks} />
          <FooterLinks title={isBn ? "কোম্পানি ও পলিসি" : "Company & Policy"} links={companyLinks} />

          <section className="col-span-2 sm:col-span-1 space-y-2 sm:space-y-3" aria-labelledby="footer-newsletter-heading">
            <div>
              <h2 id="footer-newsletter-heading" className="border-l-2 border-[#FC5C03] pl-2 text-[10.5px] sm:text-[11px] font-bold uppercase tracking-wider text-white">{isBn ? "অফার ও ডিসকাউন্ট আপডেট" : "Deals & Updates"}</h2>
              <p className="hidden sm:block mt-2 text-xs leading-5 text-gray-400">{isBn ? "নতুন সফটওয়্যার ও কুপন কোডের আপডেট পেতে ইমেইল দিয়ে যুক্ত থাকুন।" : "Subscribe with your email for new software deals and coupon codes."}</p>
            </div>
            <form onSubmit={handleSubscribe} className="flex max-w-md" aria-label="Newsletter subscription">
              <label htmlFor="footer-email" className="sr-only">{isBn ? "আপনার ইমেইল অ্যাড্রেস" : "Your email address"}</label>
              <input id="footer-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder={isBn ? "আপনার ইমেইল অ্যাড্রেস..." : "Your email address..."} className="min-w-0 flex-1 rounded-l-lg border border-gray-700 bg-gray-900 px-2.5 py-2 sm:px-3 sm:py-2.5 text-[11px] sm:text-xs text-white placeholder:text-gray-500 focus:border-[#FC5C03] focus:outline-none focus:ring-1 focus:ring-[#FC5C03]" />
              <button type="submit" className="flex shrink-0 items-center gap-1 rounded-r-lg bg-[#FC5C03] px-3 py-2 sm:px-3.5 sm:py-2.5 text-[11px] sm:text-xs font-bold text-white transition-colors hover:bg-[#EC4001] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FC5C03] focus-visible:ring-offset-2 focus-visible:ring-offset-[#15171E]"><span>{isBn ? "যুক্ত হন" : "Subscribe"}</span><Send className="h-3 w-3" /></button>
            </form>
            <div className="hidden sm:flex items-center gap-2.5 rounded-xl border border-gray-800 bg-gray-900 p-2.5"><div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FC5C03]/15 text-[#FC5C03]"><ShieldCheck className="h-4 w-4" /></div><div className="text-[11px] text-gray-300"><strong className="block text-white">{isBn ? "AI Haat ডিজিটাল স্টোর" : "AI Haat Digital Store"}</strong><span>{isBn ? "পেমেন্ট প্রসেসরের নিরাপদ চ্যানেল ব্যবহার করা হয়" : "Secured payment processor checkout"}</span></div></div>
            <FooterTrustpilotBadge isBn={isBn} />
          </section>
        </div>

        <div className="border-t border-gray-800/80 py-2.5 sm:py-5" aria-label="EPS accepted payment methods">
          <picture>
            <source media="(max-width: 639px)" srcSet="/images/payments/eps-footer-mobile-dark.webp" type="image/webp" width={800} height={141} />
            <img
              src="/images/payments/eps-footer-desktop-dark.webp"
              width={1600}
              height={82}
              decoding="async"
              alt="Pay with EPS, Visa, Mastercard, American Express, Rocket and other payment methods"
              className="h-auto w-full rounded-xl sm:rounded-2xl object-contain"
              loading="lazy"
            />
          </picture>
        </div>

        <div className="flex flex-col gap-2 border-t border-gray-800/80 py-2.5 sm:py-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10.5px] sm:text-[11px] text-gray-500 sm:justify-end"><span>© 2026 AI Haat. All Rights Reserved.</span><Link href="/privacy" prefetch={false} className="hover:text-white">প্রাইভেসি</Link><span aria-hidden="true">•</span><Link href="/terms" prefetch={false} className="hover:text-white">শর্তাবলী</Link><span aria-hidden="true">•</span><Link href="/order-tracking" prefetch={false} className="hover:text-white">অর্ডার ট্র্যাকিং</Link></div>
        </div>
      </div>
    </footer>
  );
}
