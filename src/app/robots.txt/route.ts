import { SITE_URL } from "@/lib/seo";
import { PUBLIC_ALLOW_PATHS, PRIVATE_DISALLOW_PATHS } from "@/lib/seo/crawlers";

export const dynamic = "force-static";

const CRAWLERS = [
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

/**
 * AI usage preferences (Content-Signal, https://contentsignals.org): search results and
 * AI answers may use the site; training on it is declared off.
 */
const CONTENT_SIGNAL = "Content-Signal: search=yes, ai-input=yes, ai-train=no";

export function GET() {
  const groups = CRAWLERS.map((agent) =>
    [
      `User-agent: ${agent}`,
      ...PUBLIC_ALLOW_PATHS.map((p) => `Allow: ${p}`),
      ...PRIVATE_DISALLOW_PATHS.map((p) => `Disallow: ${p}`),
      CONTENT_SIGNAL,
    ].join("\n"),
  );
  const body = [...groups, `Sitemap: ${SITE_URL}/sitemap.xml`, ""].join("\n\n");
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
