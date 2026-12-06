import React from "react";
import type { Metadata } from "next";
import { ShopClient } from "@/components/shop/ShopClient";
import { SITE_URL, safeJsonLd, buildProductListJsonLd } from "@/lib/seo";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { permanentRedirect } from "next/navigation";
import { getCategoryLandingByKey } from "@/lib/seo/categories";
import { toShopProducts } from "@/lib/commerce/card-product";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop Digital Products, AI Tools & Software Subscriptions",
  description:
    "Browse our full catalog of premium AI tools, software subscriptions, Windows 11 keys, VPNs & digital accounts at affordable BDT prices with instant delivery in Bangladesh.",
  alternates: {
    canonical: `${SITE_URL}/shop`,
  },
  openGraph: {
    title: "Shop Digital Products & AI Tools in Bangladesh | AI Haat",
    description:
      "Browse AI subscriptions, software licenses, and digital accounts with instant automated delivery in BDT.",
    url: `${SITE_URL}/shop`,
    siteName: "AI Haat",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "AI Haat Shop Catalog",
      },
    ],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Shop Digital Products & Software | AI Haat BD",
    description:
      "Explore AI tools, Windows keys, VPNs & developer subscriptions in Bangladesh.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const resolvedParams = await searchParams;
  const initialCategory = typeof resolvedParams?.category === "string" ? resolvedParams.category : "All";
  const initialQuery = typeof resolvedParams?.q === "string" ? resolvedParams.q : "";
  // Category filters have indexable landing pages; consolidate the plain ?category= URL onto them.
  // Any other filter (q, max, ...) keeps the shop URL so it is not lost.
  const onlyCategoryParam = Object.keys(resolvedParams || {}).every((key) => key === "category");
  const categoryLanding =
    initialCategory !== "All" && onlyCategoryParam ? getCategoryLandingByKey(initialCategory) : undefined;
  if (categoryLanding) {
    permanentRedirect(`/category/${categoryLanding.slug}`);
  }
  const { products } = await loadSeoCatalogSnapshot();

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "AI Haat Digital Products Catalog",
    url: `${SITE_URL}/shop`,
    description:
      "Explore genuine AI tools, Windows keys, VPNs & developer subscriptions in Bangladesh.",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: buildProductListJsonLd(
      products,
      "AI Haat Catalog",
      `${SITE_URL}/shop`,
      products.length
    ),
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE_URL}/shop` },
      ],
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionSchema) }}
      />
      <ShopClient
        // Card fields only. Sending full records made this page ~3 MB of HTML (~720 KB gzipped).
        initialProducts={toShopProducts(products)}
        initialCategory={initialCategory}
        initialQuery={initialQuery}
      />
    </>
  );
}
