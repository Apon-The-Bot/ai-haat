import React from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, ArrowUpDown } from "@/components/animated-icons/lucide";
import type { PublishedBlogItem } from "@/lib/blog/posts";
import { categoryPath } from "@/lib/seo/categories";

interface ProductRelatedGuidesProps {
  productName: string;
  category: string;
  blogs: PublishedBlogItem[];
}

export function ProductRelatedGuides({
  productName,
  category,
  blogs,
}: ProductRelatedGuidesProps) {
  if (!blogs || blogs.length === 0) return null;

  return (
    <section
      aria-label="Related Buying Guides and Comparisons"
      className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto mt-8 mb-6"
    >
      <div className="bg-white rounded-3xl border border-[#E8E8EE] p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FC5C03] mb-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>ব্যবহার গাইড ও মার্কেট তুলনা</span>
            </div>
            <h2 className="text-base sm:text-xl font-black text-[#1A1D26]">
              {productName} কেনার আগে সম্পর্কিত গাইড পড়ুন
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/compare"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E8E8EE] bg-[#FAFAFC] hover:border-[#FC5C03]/40 text-xs font-bold text-[#1A1D26] transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#FC5C03]" />
              <span>দাম ও ফিচার তুলনা</span>
            </Link>
            <Link
              href={categoryPath(category)}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#FFF2E8] text-xs font-bold text-[#FC5C03] hover:bg-[#FFE5D1] transition-colors"
            >
              <span>সব {category} দেখুন</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {blogs.map((blog) => (
            <Link
              key={blog.slug}
              href={`/blog/${encodeURIComponent(blog.slug)}`}
              className="group rounded-2xl border border-[#ECECF2] bg-[#FAFAFC]/80 hover:bg-[#FFF9F5] hover:border-[#FC5C03]/35 p-4 flex flex-col justify-between transition-all"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#FC5C03]">
                  <span>{blog.category}</span>
                  <span className="text-slate-400 font-medium normal-case">{blog.readTime}</span>
                </div>
                <h3 className="text-sm font-bold text-[#1A1D26] group-hover:text-[#FC5C03] leading-snug line-clamp-2 transition-colors">
                  {blog.title}
                </h3>
                <p className="text-xs text-[#5B6373] line-clamp-2 leading-relaxed">
                  {blog.excerpt}
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#FC5C03]">
                <span>বিস্তারিত পড়ুন</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
