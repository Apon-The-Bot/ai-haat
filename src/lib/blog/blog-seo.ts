import type { PublishedBlogItem } from "@/lib/blog/posts";
import type { Product } from "@/types";
import { SITE_URL, buildBreadcrumbJsonLd } from "@/lib/seo";

export interface ExtractedFaqItem {
  question: string;
  answer: string;
}

export interface MarkdownHeadingItem {
  id: string;
  text: string;
}

/**
 * Extracts unique `/product/<slug>` references embedded inside blog markdown content.
 */
export function extractProductSlugsFromMarkdown(content: string): string[] {
  if (!content) return [];
  const slugs: string[] = [];
  const seen = new Set<string>();
  const regex = /\/product\/([a-z0-9-]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const slug = match[1].toLowerCase();
    if (!seen.has(slug)) {
      seen.add(slug);
      slugs.push(slug);
    }
  }
  return slugs;
}

/**
 * Extracts `## ` section headings with deterministic block IDs for jump links.
 */
export function extractMarkdownToc(content: string): MarkdownHeadingItem[] {
  if (!content) return [];
  const blocks = content.trim().split(/\n\n+/);
  const toc: MarkdownHeadingItem[] = [];
  blocks.forEach((block, index) => {
    const trimmed = block.trim();
    if (trimmed.startsWith("## ")) {
      const text = trimmed.slice(3).trim();
      if (text) toc.push({ id: `section-${index}`, text });
    }
  });
  return toc;
}

/**
 * Extracts FAQ items written as `### Question?` followed by an answer block.
 */
export function extractBlogFaqsFromMarkdown(content: string): ExtractedFaqItem[] {
  if (!content) return [];
  const blocks = content.trim().split(/\n\n+/);
  const faqs: ExtractedFaqItem[] = [];

  for (let i = 0; i < blocks.length - 1; i++) {
    const cur = blocks[i].trim();
    if (!cur.startsWith("### ")) continue;
    const rawQ = cur.slice(4).trim();
    if (!/[?？]/.test(rawQ)) continue;

    const cleanQ = rawQ.replace(/^[\d০-৯]+[.)]\s*/, "").trim();
    const next = blocks[i + 1].trim();
    if (!next || next.startsWith("#") || next === "---" || next.startsWith("![")) {
      continue;
    }

    const cleanA = next
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/^>\s?/gm, "")
      .replace(/\s+/g, " ")
      .trim();

    if (cleanQ && cleanA.length >= 20) {
      faqs.push({ question: cleanQ, answer: cleanA });
    }
  }
  return faqs.slice(0, 8);
}

/**
 * Ranks related blog posts by shared product links and matching category.
 */
export function pickRelatedBlogs(
  current: PublishedBlogItem,
  allBlogs: PublishedBlogItem[],
  limit = 4
): PublishedBlogItem[] {
  const currentProducts = new Set(extractProductSlugsFromMarkdown(current.content));

  return allBlogs
    .filter((b) => b.slug !== current.slug)
    .map((candidate) => {
      let score = 0;
      if (candidate.category === current.category) score += 10;
      const candProducts = extractProductSlugsFromMarkdown(candidate.content);
      for (const s of candProducts) {
        if (currentProducts.has(s)) score += 6;
      }
      return { candidate, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

/**
 * Finds published buyer guides that mention a product slug or share its category tokens.
 */
export function findRelatedBlogsForProduct(
  product: { slug: string; name: string; category: string },
  allBlogs: PublishedBlogItem[],
  limit = 3
): PublishedBlogItem[] {
  const targetPath = `/product/${product.slug.toLowerCase()}`;
  const catTokens = product.category
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
  const nameTokens = product.name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);

  return allBlogs
    .map((blog) => {
      let score = 0;
      const hay = `${blog.title} ${blog.excerpt} ${blog.category} ${blog.content}`.toLowerCase();
      if (hay.includes(targetPath)) score += 50;
      for (const t of nameTokens) {
        if (blog.title.toLowerCase().includes(t)) score += 12;
        else if (hay.includes(t)) score += 3;
      }
      for (const c of catTokens) {
        if (blog.category.toLowerCase().includes(c)) score += 4;
      }
      return { blog, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.blog);
}

/**
 * Builds BlogPosting, BreadcrumbList, and optional FAQPage JSON-LD payloads.
 */
export function buildBlogDetailSchemas(params: {
  blog: PublishedBlogItem;
  canonicalUrl: string;
  imageUrl: string;
  publishedIso: string;
  modifiedIso: string;
  mentionedProducts: Product[];
  faqs: ExtractedFaqItem[];
}) {
  const { blog, canonicalUrl, imageUrl, publishedIso, modifiedIso, mentionedProducts, faqs } = params;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: blog.title,
    image: [imageUrl],
    datePublished: publishedIso,
    dateModified: modifiedIso,
    inLanguage: "bn-BD",
    mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
    // Linked to the site-wide Organization entity. Replace with a Person (name, url, sameAs) once posts carry real author bylines.
    author: { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "AI Haat", url: `${SITE_URL}/about` },
    publisher: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "AI Haat",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/images/logo.png` },
    },
    description: blog.excerpt,
    ...(mentionedProducts.length > 0
      ? {
          about: mentionedProducts.map((p) => ({
            "@type": "Thing",
            name: p.name,
            url: `${SITE_URL}/product/${encodeURIComponent(p.slug)}`,
          })),
        }
      : {}),
  };

  const faqJsonLd =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  const breadcrumbsJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Blog", url: `${SITE_URL}/blog` },
    { name: blog.title, url: canonicalUrl },
  ]);

  return { articleJsonLd, faqJsonLd, breadcrumbsJsonLd };
}
