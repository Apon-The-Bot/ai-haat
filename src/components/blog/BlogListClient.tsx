"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Clock, ChevronRight, Search } from "@/components/animated-icons/lucide";
import { BLOGS } from "@/data/blogs";
import { SafeImage } from "@/components/SafeImage";
import type { BlogItem } from "@/types";

export function BlogListClient({ blogs = BLOGS }: { blogs?: BlogItem[] }) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of blogs) {
      const cat = (b.category || "General").trim();
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return ["All", ...Array.from(counts.keys())];
  }, [blogs]);

  const filteredBlogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return blogs.filter((b) => {
      if (selectedCategory !== "All" && b.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${b.title} ${b.excerpt} ${b.category} ${b.slug}`.toLowerCase();
      return hay.includes(q);
    });
  }, [blogs, selectedCategory, searchQuery]);

  return (
    <div className="w-full bg-white py-8 sm:py-12 min-h-[75vh]">
      <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto space-y-8">
        {/* Title */}
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FFF2E8] text-[#FC5C03] rounded-full text-xs font-bold uppercase tracking-wider mb-2">
            <BookOpen className="w-3.5 h-3.5" />
            <span>ব্লগ, রিভিউ ও তুলনামূলক গাইড ({blogs.length}টি আর্টিকেল)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A1D26] tracking-tight">
            ডিজিটাল টেক, AI টুলস ও সাবস্ক্রিপশন গাইড
          </h1>
          <p className="text-xs sm:text-sm text-[#4B5563] mt-1.5 leading-relaxed">
            বাংলাদেশে ক্রেডিট কার্ড ছাড়াই প্রিমিয়াম AI টুলস, সফটওয়্যার, VPN, ক্লাউড হোস্টিং ও গিফট কার্ড কেনা এবং ব্যবহারের পূর্ণাঙ্গ বাংলা ও ইংরেজি গাইড।
          </p>
        </div>

        {/* Search & Category Filters */}
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="relative max-w-md mx-auto">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="টুল বা গাইড খুঁজুন (যেমন: ChatGPT, VPN, GitHub, Suno)..."
              className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-[#E8E8EE] bg-[#FAFAFC] focus:bg-white focus:outline-none focus:border-[#FC5C03]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? "bg-[#FC5C03] text-white shadow-xs"
                      : "bg-[#F4F5F8] text-slate-700 hover:bg-[#FFF2E8] hover:text-[#FC5C03]"
                  }`}
                >
                  {cat === "All" ? `সব গাইড (${blogs.length})` : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Blog Posts Grid */}
        {filteredBlogs.length === 0 ? (
          <div className="max-w-md mx-auto text-center py-12 px-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50">
            <p className="text-sm font-bold text-slate-700">আপনার খোঁজা টপিকে কোনো গাইড পাওয়া যায়নি।</p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
              }}
              className="mt-3 px-4 py-2 bg-[#FC5C03] text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              সব আর্টিকেল দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {filteredBlogs.map((blog) => (
              <Link
                key={blog.id}
                href={`/blog/${encodeURIComponent(blog.slug)}`}
                className="bg-white rounded-2xl border border-[#E8E8EE] overflow-hidden shadow-2xs hover:border-[#FC5C03]/50 hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="relative aspect-video w-full bg-gray-50 overflow-hidden">
                    <SafeImage
                      src={blog.image}
                      alt={blog.title}
                      aspectRatio="16/9"
                      objectFit="cover"
                      className="group-hover:scale-105 transition-transform duration-300"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 bg-[#1A1D26]/90 backdrop-blur-xs text-white text-[10px] font-bold rounded-md">
                      {blog.category}
                    </span>
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-[11px] text-gray-400">
                      <span>{blog.date}</span>
                      <span>•</span>
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{blog.readTime}</span>
                      </div>
                    </div>

                    <h2 className="text-base font-bold text-[#1A1D26] group-hover:text-[#FC5C03] transition-colors leading-snug line-clamp-2">
                      {blog.title}
                    </h2>

                    <p className="text-xs text-[#4B5563] line-clamp-2 leading-relaxed">
                      {blog.excerpt}
                    </p>
                  </div>
                </div>

                <div className="p-5 pt-0">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FC5C03] group-hover:translate-x-1 transition-transform">
                    <span>সম্পূর্ণ আর্টিকেল পড়ুন</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
