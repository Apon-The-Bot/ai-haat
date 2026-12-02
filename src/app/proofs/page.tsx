import React from "react";
import type { Metadata } from "next";
import { ProofsClient } from "@/components/proofs/ProofsClient";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/proofs`;

export const metadata: Metadata = {
  title: "Verified Customer Delivery Proofs & Reviews | AI Haat",
  description:
    "Explore verified customer delivery proofs, transaction records, and real reviews for AI subscriptions, software licenses & digital accounts in Bangladesh.",
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: "Customer Delivery Proofs & Reviews | AI Haat",
    description:
      "Verified customer delivery proofs and real reviews of AI subscriptions and software licenses in Bangladesh.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "AI Haat Delivery Proofs" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Customer Delivery Proofs & Reviews | AI Haat",
    description: "Verified delivery proofs and customer reviews on AI Haat Bangladesh.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function ProofsPage() {
  const proofsSchema = buildWebPageJsonLd({
    name: "AI Haat Delivery Proofs and Customer Reviews",
    url: canonicalUrl,
    description: "Verified customer delivery proofs and real reviews for AI Haat digital products.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Delivery Proofs", url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(proofsSchema),
        }}
      />
      <ProofsClient />
    </>
  );
}
