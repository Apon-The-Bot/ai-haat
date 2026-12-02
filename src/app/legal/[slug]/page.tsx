import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getLegalDocument, legalDocuments } from "@/lib/legal/documents";
import { LegalDocumentPage } from "@/components/legal/LegalDocumentPage";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

export function generateStaticParams() {
  return legalDocuments.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const document = getLegalDocument(slug);
  if (!document) {
    return {
      title: "Legal Document Not Found | AI Haat",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `${SITE_URL}/legal/${encodeURIComponent(document.slug)}`;

  return {
    title: `${document.titleEn} | AI Haat`,
    description: document.summaryBn,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${document.titleEn} | AI Haat`,
      description: document.summaryBn,
      url: canonicalUrl,
      siteName: "AI Haat",
      images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: document.titleEn }],
      locale: "bn_BD",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${document.titleEn} | AI Haat`,
      description: document.summaryBn,
      images: ["/images/og-image.png"],
      creator: "@aihaat_bd",
    },
  };
}

export default async function LegalDocumentRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const document = getLegalDocument(slug);
  if (!document) notFound();

  const canonicalUrl = `${SITE_URL}/legal/${encodeURIComponent(document.slug)}`;
  const schema = buildWebPageJsonLd({
    name: `${document.titleEn} — AI Haat`,
    url: canonicalUrl,
    description: document.summaryBn,
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Legal Center", url: `${SITE_URL}/legal` },
      { name: document.titleEn, url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(schema) }}
      />
      <LegalDocumentPage document={document} />
    </>
  );
}
