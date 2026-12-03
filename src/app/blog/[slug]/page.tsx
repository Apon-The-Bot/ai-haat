import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { SafeImage } from "@/components/SafeImage";
import { Clock, Calendar, ArrowLeft, ShoppingBag, Sparkles, ChevronRight } from "@/components/animated-icons/lucide";

import { SITE_URL, safeJsonLd, resolveAbsoluteAssetUrl } from "@/lib/seo";
import { BlogMarkdownContent } from "@/components/blog/safe-markdown";
import { BlogTableOfContents, BlogMentionedProducts } from "@/components/blog/BlogConversionBlocks";
import { getAllProducts } from "@/lib/products-db";
import { PRODUCTS } from "@/data/products";
import { resolveMentionedProducts } from "@/lib/seo/product-jsonld-extra";
import {
  buildBlogDetailSchemas,
  extractBlogFaqsFromMarkdown,
  extractMarkdownToc,
  extractProductSlugsFromMarkdown,
  pickRelatedBlogs,
} from "@/lib/blog/blog-seo";
import {
  getPublishedBlogBySlug,
  getPublishedBlogs,
  resolveBlogIsoTimestamp,
} from "@/lib/blog/posts";

// ISR: posts are cached and refreshed hourly; unknown slugs render on demand.
export const revalidate = 3600;
export const dynamicParams = true;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const blogs = await getPublishedBlogs();
  return blogs.map((blog) => ({
    slug: blog.slug,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const blog = await getPublishedBlogBySlug(slug);
  if (!blog) {
    return {
      title: "Blog Not Found",
      robots: { index: false, follow: false },
    };
  }

  const canonicalUrl = `${SITE_URL}/blog/${encodeURIComponent(blog.slug)}`;
  const imageUrl = resolveAbsoluteAssetUrl(blog.image);
  const publishedIso = resolveBlogIsoTimestamp(blog.createdAt, blog.date);
  const modifiedIso = resolveBlogIsoTimestamp(blog.updatedAt || blog.createdAt, blog.date);

  return {
    title: { absolute: `${blog.title} — AI Haat Blog` },
    description: blog.excerpt,
    keywords: [blog.title, blog.category, "AI Haat Blog", "AI Tools Bangladesh"],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: blog.title,
      description: blog.excerpt,
      url: canonicalUrl,
      siteName: "AI Haat",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: blog.title,
        },
      ],
      type: "article",
      locale: "bn_BD",
      publishedTime: publishedIso,
      modifiedTime: modifiedIso,
      authors: ["AI Haat Editorial Team"],
    },
    twitter: {
      card: "summary_large_image",
      title: blog.title,
      description: blog.excerpt,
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

export default async function BlogDetailPage({ params }: Props) {
  const { slug } = await params;
  const [blog, allBlogs, dbProducts] = await Promise.all([
    getPublishedBlogBySlug(slug),
    getPublishedBlogs(),
    getAllProducts().catch(() => PRODUCTS),
  ]);

  if (!blog) {
    notFound();
  }

  const catalog = dbProducts && dbProducts.length > 0 ? dbProducts : PRODUCTS;
  const relatedBlogs = pickRelatedBlogs(blog, allBlogs, 4);
  const tocItems = extractMarkdownToc(blog.content);
  const extractedFaqs = extractBlogFaqsFromMarkdown(blog.content);
  const mentionedProducts = resolveMentionedProducts(
    extractProductSlugsFromMarkdown(blog.content),
    catalog,
    6
  );
  const canonicalUrl = `${SITE_URL}/blog/${encodeURIComponent(blog.slug)}`;
  const imageUrl = resolveAbsoluteAssetUrl(blog.image);
  const publishedIso = resolveBlogIsoTimestamp(blog.createdAt, blog.date);
  const modifiedIso = resolveBlogIsoTimestamp(blog.updatedAt || blog.createdAt, blog.date);

  const { articleJsonLd, faqJsonLd, breadcrumbsJsonLd } = buildBlogDetailSchemas({
    blog,
    canonicalUrl,
    imageUrl,
    publishedIso,
    modifiedIso,
    mentionedProducts,
    faqs: extractedFaqs,
  });

  return (
    <div className="w-full bg-white py-8 sm:py-14 min-h-screen">
      {/* Schema.org Structured Data with Safe Serializer */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbsJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(faqJsonLd) }}
        />
      )}

      <div className="max-w-4xl w-[calc(100%-24px)] md:w-[calc(100%-40px)] mx-auto space-y-8">
        
        {/* Back Link */}
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#FC5C03] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>সকল ব্লগ আর্টিকেলে ফিরে যান</span>
        </Link>

        {/* Header Information */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-[#FFF2E8] text-[#FC5C03] rounded-full text-xs font-bold uppercase tracking-wider">
              {blog.category}
            </span>
            <div className="flex items-center gap-1 text-xs text-slate-400 font-medium">
              <Clock className="w-3.5 h-3.5" />
              <span>{blog.readTime}</span>
            </div>
            <span className="text-slate-300">•</span>
            <div className="flex items-center gap-1 text-xs text-slate-400 font-medium">
              <Calendar className="w-3.5 h-3.5" />
              <span>{blog.date}</span>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-slate-900 leading-tight tracking-tight">
            {blog.title}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-medium">
            {blog.excerpt}
          </p>
        </div>

        {/* Hero Image */}
        <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-100">
          <SafeImage
            src={blog.image}
            alt={blog.title}
            aspectRatio="16/9"
            objectFit="cover"
            priority
            sizes="(max-width: 1024px) 100vw, 896px"
          />
        </div>

        {/* Table of Contents */}
        <BlogTableOfContents items={tocItems} />

        {/* Article Body */}
        <BlogMarkdownContent content={blog.content} />

        {/* Indirect Conversion Mentioned Product Cards */}
        <BlogMentionedProducts products={mentionedProducts} />

        {/* Call to Action Card */}
        <div className="p-6 sm:p-8 bg-gradient-to-br from-[#1A1D26] to-[#0F172A] rounded-3xl text-white space-y-4 shadow-xl border border-slate-800">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FC5C03]/20 border border-[#FC5C03]/40 rounded-full text-[#FC5C03] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Haat Official Store</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black">
            প্রিমিয়াম এআই ও সফটওয়্যার সাবস্ক্রিপশন কিনতে চান?
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
            ChatGPT Plus, Claude Pro, Midjourney, Windows 11 Pro Retail Key এবং VPN সহ যেকোনো ডিজিটাল সেবা সরাসরি বিকাশ বা নগদ পেমেন্টে মুহূর্তের মধ্যে গ্রহণ করুন।
          </p>
          <div className="pt-2">
            <Link
              href="/shop"
              className="px-6 py-3 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all inline-flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>প্রোডাক্ট ক্যাটালগ দেখুন</span>
            </Link>
          </div>
        </div>

        {/* Related Articles */}
        {relatedBlogs.length > 0 && (
          <div className="space-y-4 pt-8 border-t border-slate-200">
            <h3 className="text-lg font-black text-slate-900">অন্যান্য সম্পর্কিত আর্টিকেল</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {relatedBlogs.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/blog/${rel.slug}`}
                  className="p-4 bg-slate-50 hover:bg-[#FFF2E8]/40 border border-slate-200 hover:border-[#FC5C03]/30 rounded-2xl transition-all group flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-[#FC5C03] uppercase tracking-wider block">
                      {rel.category}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#FC5C03] transition-colors leading-snug">
                      {rel.title}
                    </h4>
                  </div>
                  <div className="pt-3 flex items-center justify-between text-xs text-slate-400">
                    <span>{rel.readTime}</span>
                    <ChevronRight className="w-4 h-4 text-[#FC5C03] group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
