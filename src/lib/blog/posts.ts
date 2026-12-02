import { prisma } from "@/lib/prisma";
import { BLOGS } from "@/data/blogs";
import type { BlogItem } from "@/types";

export interface PublishedBlogItem extends BlogItem {
  createdAt?: string;
  updatedAt?: string;
}

export async function getPublishedBlogs(): Promise<PublishedBlogItem[]> {
  const bySlug = new Map<string, PublishedBlogItem>();

  try {
    const dbBlogs = await prisma.blog.findMany({
      where: { published: true },
      orderBy: { createdAt: "desc" },
    });

    for (const b of dbBlogs) {
      if (!b.slug) continue;
      bySlug.set(b.slug, {
        id: b.id,
        slug: b.slug,
        title: b.title,
        category: b.category,
        date: b.createdAt.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        }),
        readTime: b.readTime,
        image: b.image,
        excerpt: b.excerpt,
        content: b.content,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
      });
    }
  } catch (err) {
    console.warn("[Blog DB fallback to static BLOGS]:", err);
  }

  for (const staticBlog of BLOGS) {
    if (!staticBlog.slug || bySlug.has(staticBlog.slug)) continue;
    bySlug.set(staticBlog.slug, { ...staticBlog });
  }

  return Array.from(bySlug.values());
}

export async function getPublishedBlogBySlug(
  slug: string
): Promise<PublishedBlogItem | null> {
  const blogs = await getPublishedBlogs();
  return blogs.find((b) => b.slug === slug) || null;
}

export function resolveBlogIsoTimestamp(
  value?: string,
  fallbackDateLabel?: string
): string {
  if (value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  if (fallbackDateLabel) {
    const parsed = new Date(fallbackDateLabel);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return "2026-08-01T08:00:00+06:00";
}
