import React, { Suspense, cache } from "react";
import type { Metadata } from "next";
import { HomePageClient } from "@/components/home/HomePageClient";
import { Hero } from "@/components/home/Hero";
import { HeroFeatured, HeroFeaturedSkeleton } from "@/components/home/HeroFeatured";
import { selectFeaturedProducts } from "@/lib/commerce/category-filter";
import {
  SITE_URL,
  safeJsonLd,
  ORGANIZATION_SCHEMA,
  WEBSITE_SCHEMA,
  buildProductListJsonLd,
  buildHowToOrderJsonLd,
} from "@/lib/seo";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { buildFaqPageJsonLd } from "@/lib/seo";
import { HOME_FAQS } from "@/lib/seo/home-faq";
import { toCardProducts } from "@/lib/commerce/card-product";

// Price and stock must always be live from the server: no ISR/page caching here.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI Haat (এআই হাট) — AI Tools, Software & Digital Products in Bangladesh",
  description:
    "Find AI tools, software subscriptions, VPNs and digital products for work, learning and creating in Bangladesh. Pay in BDT and access your order from your account.",
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: "AI Haat — Find Your Next Digital Upgrade",
    description:
      "AI tools, software subscriptions and digital products for Bangladesh-based creators, students, developers and teams.",
    url: SITE_URL,
    siteName: "AI Haat",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "AI Haat Marketplace Bangladesh",
      },
    ],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Haat — Premium Digital Products & Software Marketplace",
    description:
      "Buy ChatGPT Plus, Claude, Midjourney, Windows keys & developer tools in Bangladesh with instant delivery in BDT.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

// One live catalogue read per request, shared by the hero strip and the shelves.
const getHomeCatalog = cache(async () => (await loadSeoCatalogSnapshot()).products);

/** Hero featured strip: streams in on its own so the hero text paints first. */
async function HomeFeatured() {
  const products = await getHomeCatalog();
  return <HeroFeatured products={toCardProducts(selectFeaturedProducts(products).slice(0, 6))} />;
}

/** Shelves, FAQ etc. plus the product-list JSON-LD; streams after the hero. */
async function HomeBody() {
  const products = await getHomeCatalog();
  const productListSchema = buildProductListJsonLd(
    products,
    "AI Haat Featured Digital Products",
    SITE_URL,
    24
  );
  const featuredIds = selectFeaturedProducts(products).slice(0, 6).map((p) => p.id);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productListSchema) }}
      />
      {/* Listing UI only needs card fields; full descriptions stay server-side. */}
      <HomePageClient initialProducts={toCardProducts(products)} featuredIds={featuredIds} />
    </>
  );
}

// The page itself does not wait for data: the hero (the mobile LCP element) is sent
// in the first bytes, and the product parts stream in behind it. Previously the
// whole ~2 MB page was one streamed block, so the hero could not paint until all
// shelves had been downloaded and parsed.
export default function HomePage() {
  const howToSchema = buildHowToOrderJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(ORGANIZATION_SCHEMA) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(WEBSITE_SCHEMA) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(howToSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(buildFaqPageJsonLd(HOME_FAQS)) }}
      />

      <div className="w-full bg-white">
        {/* 1. HOMEPAGE HERO */}
        <Hero
          featured={
            <Suspense fallback={<HeroFeaturedSkeleton />}>
              <HomeFeatured />
            </Suspense>
          }
        />
        {/* Tall placeholder keeps the footer below the fold while shelves stream in. */}
        <Suspense fallback={<div className="min-h-[100svh]" aria-hidden="true" />}>
          <HomeBody />
        </Suspense>
      </div>
    </>
  );
}
