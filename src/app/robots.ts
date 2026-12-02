import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { PUBLIC_ALLOW_PATHS, PRIVATE_DISALLOW_PATHS } from "@/lib/seo/crawlers";

const DEDICATED_CRAWLERS = [
  "*",
  "Googlebot",
  "Googlebot-Image",
  "Google-InspectionTool",
  "Google-Extended",
  "GoogleOther",
  "Bingbot",
  "msnbot",
  "Bravebot",
  "OAI-SearchBot",
  "GPTBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-Web",
  "anthropic-ai",
  "Applebot",
  "Applebot-Extended",
  "DuckDuckBot",
  "Meta-ExternalAgent",
  "Amazonbot",
  "YouBot",
  "Cohere-ai",
] as const;

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: DEDICATED_CRAWLERS.map((userAgent) => ({
      userAgent,
      allow: [...PUBLIC_ALLOW_PATHS],
      disallow: [...PRIVATE_DISALLOW_PATHS],
    })),
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
