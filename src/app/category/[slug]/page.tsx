import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopClient } from "@/components/shop/ShopClient";
import { SITE_URL, safeJsonLd, buildProductListJsonLd } from "@/lib/seo";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { filterProductsByCategory } from "@/lib/commerce/category-filter";
import { CATEGORY_LANDINGS, getCategoryLandingBySlug } from "@/lib/seo/categories";

export const revalidate = 1800;

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return CATEGORY_LANDINGS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const landing = getCategoryLandingBySlug(slug);
  if (!landing) return { title: "Category not found", robots: { index: false, follow: true } };

  const canonicalUrl = `${SITE_URL}/category/${landing.slug}`;
  const title = `${landing.titleEn} Price in Bangladesh`;
  const description = `${landing.introBn} Buy ${landing.titleEn} in Bangladesh with BDT pricing and digital delivery.`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${title} | AI Haat`,
      description,
      url: canonicalUrl,
      siteName: "AI Haat",
      images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: landing.headingBn }],
      locale: "bn_BD",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | AI Haat`,
      description,
      images: ["/images/og-image.png"],
    },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const landing = getCategoryLandingBySlug(slug);
  if (!landing) notFound();

  const canonicalUrl = `${SITE_URL}/category/${landing.slug}`;
  const { products } = await loadSeoCatalogSnapshot();
  const categoryProducts = filterProductsByCategory(products, landing.key);

  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: landing.headingBn,
    url: canonicalUrl,
    description: landing.introBn,
    inLanguage: "bn-BD",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: buildProductListJsonLd(categoryProducts, landing.titleEn, canonicalUrl, categoryProducts.length),
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Shop", item: `${SITE_URL}/shop` },
        { "@type": "ListItem", position: 3, name: landing.titleEn, item: canonicalUrl },
      ],
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionSchema) }} />
      <ShopClient
        initialProducts={products}
        initialCategory={landing.key}
        heading={landing.headingBn}
        intro={landing.introBn}
      />
    </>
  );
}
