import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/seo";
import { SUPPORT_EMAIL, supportWhatsAppUrl, SUPPORT_PHONE_E164 } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Contact AI Haat",
  description: "Contact AI Haat for orders, payments, delivery and product questions.",
  alternates: { canonical: `${SITE_URL}/contact` },
};

export default function ContactPage() {
  return (
    <main className="mx-auto w-[calc(100%-24px)] max-w-2xl py-12">
      <h1 className="text-2xl font-black text-[#1A1D26] sm:text-3xl">Contact AI Haat</h1>
      <p className="mt-2 text-sm text-[#4B5563]">Tell us your order number or product name so we can help faster.</p>

      <ul className="mt-8 space-y-3">
        <li className="rounded-2xl border border-[#E8E8EE] bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7A8190]">Email</p>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-1 block text-base font-bold text-[#FC5C03]">
            {SUPPORT_EMAIL}
          </a>
        </li>
        {SUPPORT_PHONE_E164 && (
          <li className="rounded-2xl border border-[#E8E8EE] bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[#7A8190]">WhatsApp</p>
            <a href={supportWhatsAppUrl()} className="mt-1 block text-base font-bold text-[#FC5C03]">
              {SUPPORT_PHONE_E164}
            </a>
          </li>
        )}
        <li className="rounded-2xl border border-[#E8E8EE] bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7A8190]">Orders</p>
          <Link href="/order-tracking" className="mt-1 block text-base font-bold text-[#FC5C03]">
            Track an order
          </Link>
        </li>
      </ul>
    </main>
  );
}
