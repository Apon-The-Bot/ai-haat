import React from "react";
import type { Metadata } from "next";
import { AboutClient } from "@/components/about/AboutClient";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/about`;

export const metadata: Metadata = {
  title: "About Us — Digital Software & AI Marketplace | AI Haat",
  description:
    "Learn about AI Haat's mission, authentic digital product sourcing, fast automated delivery, and 24/7 customer support in Bangladesh.",
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: "About AI Haat — Digital Products & Software Marketplace",
    description:
      "AI Haat's platform for AI subscriptions, software licenses, and digital tools in Bangladesh.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "About AI Haat" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "About AI Haat | Digital Products Marketplace BD",
    description: "Learn about AI Haat's mission, fast digital delivery, and customer support in Bangladesh.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function AboutPage() {
  const aboutSchema = buildWebPageJsonLd({
    type: "AboutPage",
    name: "About AI Haat",
    url: canonicalUrl,
    description:
      "Learn about AI Haat's mission, authentic digital products, fast automated delivery, and support.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "About", url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(aboutSchema),
        }}
      />
      <AboutClient />
    </>
  );
}
