import React from "react";
import type { Metadata } from "next";
import { ComparisonView } from "@/components/compare/ComparisonView";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/compare`;

export const metadata: Metadata = {
  title: "AI Tools Comparison | ChatGPT vs Claude vs Midjourney | AI Haat",
  description:
    "Compare features, pricing in BDT, context limits, and capabilities of ChatGPT Plus, Claude Pro, Midjourney, Canva Pro, and GitHub Copilot in Bangladesh.",
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: "AI Tools Comparison in Bangladesh | AI Haat",
    description:
      "Side-by-side comparison of ChatGPT Plus, Claude Pro, Midjourney, Canva Pro, and GitHub Copilot pricing in BDT.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "AI Haat Tool Comparison" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Tools Comparison | AI Haat BD",
    description: "Compare AI tool plans, context limits, and BDT prices in Bangladesh.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function ComparePage() {
  const schema = buildWebPageJsonLd({
    name: "AI Tools Comparison — AI Haat",
    url: canonicalUrl,
    description:
      "Compare AI subscriptions, models, and BDT pricing in Bangladesh.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Compare AI Tools", url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <div className="min-h-screen bg-slate-50/50">
        <ComparisonView />
      </div>
    </>
  );
}
