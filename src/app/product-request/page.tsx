import React from "react";
import type { Metadata } from "next";
import { ProductRequestClient } from "@/components/product-request/ProductRequestClient";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/product-request`;

export const metadata: Metadata = {
  title: "Request Custom Software or AI Subscription | AI Haat",
  description:
    "Cannot find what you need? Submit a custom software or AI tool pre-order request on AI Haat. Fast sourcing at transparent BDT pricing in Bangladesh.",
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: "Request Custom Software & AI Tools | AI Haat",
    description: "Submit custom software and subscription requests for sourcing in Bangladesh.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "AI Haat Custom Product Request" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Request Custom Software or AI Tools | AI Haat",
    description: "Submit custom software and AI tool pre-order requests in BDT.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function ProductRequestPage() {
  const requestSchema = buildWebPageJsonLd({
    name: "AI Haat Custom Product & Pre-Order Request Hub",
    url: canonicalUrl,
    description: "Request custom digital products, software tools, or subscriptions in Bangladesh.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Product Request", url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(requestSchema),
        }}
      />
      <ProductRequestClient />
    </>
  );
}
