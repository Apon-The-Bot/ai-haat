import React, { cache } from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProductBySlug, getAllProducts } from "@/lib/products-db";
import { PRODUCTS } from "@/data/products";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { SITE_URL, safeJsonLd } from "@/lib/seo";
import { loadProductCardData } from "@/lib/og/product-card-data";
import {
  buildProductJsonLdOffers,
  getDefaultProductMetaCatalogId,
} from "@/lib/analytics/meta-catalog-id";
import { buildProductFaqJsonLd, getProductAeoMeta } from "@/lib/aeo-faq";
import { getPublishedBlogs } from "@/lib/blog/posts";
import { findRelatedBlogsForProduct } from "@/lib/blog/blog-seo";
import {
  buildProductAdditionalProperties,
  buildProductSubjectOfArticles,
  buildAggregateRatingFromReviews,
  resolveProductBrand,
} from "@/lib/seo/product-jsonld-extra";
import { categoryPath } from "@/lib/seo/categories";
import { ProductRelatedGuides } from "@/components/product/ProductRelatedGuides";

const getProductForRender = cache(getProductBySlug);
const getAeoMetaForRender = cache(getProductAeoMeta);

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

// Rendered per request so stock and price in Offer schema stay exact.
export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  try {
    const products = await getAllProducts();
    const list = products && products.length > 0 ? products : PRODUCTS;
    return list.map((product) => ({
      slug: product.slug,
    }));
  } catch {
    return PRODUCTS.map((product) => ({
      slug: product.slug,
    }));
  }
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductForRender(slug);

  if (!product) {
    return {
      title: "Product Not Found",
      description: "The requested digital product or software subscription was not found on AI Haat.",
      robots: { index: false, follow: false },
    };
  }

  const aeoMeta = await getAeoMetaForRender(product.slug);
  const imageAlt = aeoMeta.imageAlt?.trim() || product.name;

  const ogVer = (await loadProductCardData(product.slug))?.version ?? "missing";
  const imageUrl = `${SITE_URL}/og/product/${encodeURIComponent(product.slug)}.png?v=${ogVer}`;

  const cleanTitle =
    product.seoTitle?.trim() || `${product.name} — Buy in Bangladesh (BDT) | AI Haat`;
  const cleanDescription =
    product.seoDescription?.trim() ||
    product.shortDesc ||
    product.descriptionBangla?.slice(0, 160) ||
    `${product.name} — Instant digital delivery in Bangladesh with bKash and Nagad payment.`;
  const customKeywords = (product.seoKeywords || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  const mergedKeywords = Array.from(
    new Set([
      ...customKeywords,
      product.name,
      `${product.name} price in Bangladesh`,
      `${product.name} BD bKash`,
      `${product.name} Nagad`,
      `${product.category} Bangladesh`,
      "AI Subscriptions Bangladesh",
      "Digital Products BD",
      "AI Haat",
    ])
  );

  const canonicalUrl = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
  const metadataTitle = /\bAI Haat\b/i.test(cleanTitle)
    ? { absolute: cleanTitle }
    : cleanTitle;

  return {
    title: metadataTitle,
    description: cleanDescription,
    keywords: mergedKeywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: cleanTitle,
      description: cleanDescription,
      url: canonicalUrl,
      siteName: "AI Haat",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: imageAlt,
        },
      ],
      type: "website",
      locale: "bn_BD",
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | AI Haat BD`,
      description: cleanDescription,
      images: [imageUrl],
      creator: "@aihaat_bd",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProductForRender(slug);

  if (!product) {
    notFound();
  }

  const [aeoMeta, allBlogs] = await Promise.all([
    getAeoMetaForRender(product.slug),
    getPublishedBlogs(),
  ]);
  const relatedBlogs = findRelatedBlogsForProduct(
    { slug: product.slug, name: product.name, category: product.category },
    allBlogs,
    3
  );

  const imageUrl = product.image?.startsWith("http")
    ? product.image
    : `${SITE_URL}${product.image?.startsWith("/") ? "" : "/"}${product.image || "images/logo.png"}`;

  const canonicalUrl = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
  const inStock = product.inStock !== false;

  // 1. FACTUAL PRODUCT JSON-LD SCHEMA
  const productBrand = resolveProductBrand(product.name);

  const additionalProperties = buildProductAdditionalProperties(product.specifications);
  const subjectOfArticles = buildProductSubjectOfArticles(relatedBlogs);
  const defaultCatalogId = getDefaultProductMetaCatalogId(product);
  const productJsonLd: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url: canonicalUrl,
    image: [imageUrl],
    description: product.shortDesc || product.descriptionBangla || product.name,
    sku: defaultCatalogId,
    productID: defaultCatalogId,
    mpn: product.slug,
    inLanguage: "bn-BD",
    ...(productBrand ? { brand: productBrand } : {}),
    category: product.category,
    ...(additionalProperties.length > 0 ? { additionalProperty: additionalProperties } : {}),
    ...(subjectOfArticles.length > 0 ? { subjectOf: subjectOfArticles } : {}),
    offers: buildProductJsonLdOffers({
      productId: product.id,
      productName: product.name,
      canonicalUrl,
      siteUrl: SITE_URL,
      inStock,
      minPriceBDT: product.minPriceBDT,
      maxPriceBDT: product.maxPriceBDT,
      variations: product.variations,
    }),
  };

  // AggregateRating is computed only from approved review records, never stored seed values
  const aggregateRating = buildAggregateRatingFromReviews(product.reviews);
  if (aggregateRating) {
    productJsonLd.aggregateRating = aggregateRating;
  }

  // Only emit reviews that are real records with a real publication date
  const datedReviews = (product.reviews || []).filter((rev) => Boolean(rev.date));
  if (datedReviews.length > 0) {
    productJsonLd.review = datedReviews.slice(0, 5).map((rev) => ({
      "@type": "Review",
      author: {
        "@type": "Person",
        name: rev.author,
      },
      datePublished: rev.date,
      reviewBody: rev.comment,
      reviewRating: {
        "@type": "Rating",
        ratingValue: rev.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  // 2. BREADCRUMBLIST JSON-LD SCHEMA
  const breadcrumbsJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: product.category,
        item: `${SITE_URL}${categoryPath(product.category)}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: canonicalUrl,
      },
    ],
  };

  const faqJsonLd = buildProductFaqJsonLd({
    name: product.name,
    warranty: product.info?.warranty,
    deviceSupport: product.info?.deviceSupport,
    customFaqs: aeoMeta.faqs,
  });

  return (
    <>
      {/* Schema.org Structured Data Injection using Safe Serializer */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbsJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
      />

      {/* Interactive Client Component */}
      <ProductDetailClient
        product={product}
        aeoFaqs={aeoMeta.faqs}
        imageAlt={aeoMeta.imageAlt}
      />

      {/* Bidirectional Internal Links to Buyer Guides & Comparisons */}
      <ProductRelatedGuides
        productName={product.name}
        category={product.category}
        blogs={relatedBlogs}
      />
    </>
  );
}
