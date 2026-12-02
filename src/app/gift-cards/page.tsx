import React from "react";
import type { Metadata } from "next";
import { GiftCardsClient } from "@/components/gift-cards/GiftCardsClient";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/gift-cards`;

export const metadata: Metadata = {
  title: "Digital Gift Cards & Vouchers (BDT) | AI Haat",
  description:
    "Send AI Haat digital gift cards in BDT (৳500 to ৳5,000) redeemable for ChatGPT Plus, Claude Pro, Canva Pro, Windows keys, and VPN subscriptions.",
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: "AI Haat Digital Gift Cards | Gift AI Tools in Bangladesh",
    description:
      "Create instant digital vouchers valid for 365 days across AI subscriptions, software keys, and creative tools on AI Haat.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "AI Haat Gift Cards" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Digital Gift Cards (BDT) | AI Haat",
    description: "Gift ChatGPT Plus, Canva Pro, and software licenses in Bangladesh.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function GiftCardsPage() {
  const schema = buildWebPageJsonLd({
    name: "AI Haat Digital Gift Cards",
    url: canonicalUrl,
    description:
      "BDT digital gift cards redeemable for AI tools and software subscriptions on AI Haat.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Gift Cards", url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <GiftCardsClient />
    </>
  );
}
