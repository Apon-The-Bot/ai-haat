export const SEARCH_CRAWLER_AGENTS = [
  "Googlebot",
  "Googlebot-Image",
  "Googlebot-News",
  "Googlebot-Video",
  "Google-InspectionTool",
  "Google-Extended",
  "GoogleOther",
  "Storebot-Google",
  "Bingbot",
  "msnbot",
  "BingPreview",
  "adidxbot",
  "Bravebot",
  "BraveSearch",
  "DuckDuckBot",
  "Applebot",
  "Applebot-Extended",
] as const;

export const AI_GEO_CRAWLER_AGENTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-Web",
  "anthropic-ai",
  "Meta-ExternalAgent",
  "Amazonbot",
  "YouBot",
  "Cohere-ai",
] as const;

export const SOCIAL_PREVIEW_BOT_AGENTS = [
  "facebookexternalhit",
  "Twitterbot",
  "LinkedInBot",
  "WhatsApp",
  "TelegramBot",
] as const;

export const WHITELISTED_CRAWLER_TOKENS = [
  ...SEARCH_CRAWLER_AGENTS,
  ...AI_GEO_CRAWLER_AGENTS,
  ...SOCIAL_PREVIEW_BOT_AGENTS,
] as const;

const escapedTokens = WHITELISTED_CRAWLER_TOKENS.map((token) =>
  token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
);

export const WHITELISTED_CRAWLER_REGEX = new RegExp(
  `(?:${escapedTokens.join("|")})`,
  "i"
);

export function isWhitelistedSearchOrAiBot(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  return WHITELISTED_CRAWLER_REGEX.test(userAgent);
}

export function isPublicReadOnlyCrawlerRequest(req: {
  method?: string;
  headers: Pick<Headers, "get">;
}): boolean {
  const method = (req.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") return false;
  return isWhitelistedSearchOrAiBot(req.headers.get("user-agent"));
}

export const PUBLIC_ALLOW_PATHS = [
  "/",
  "/shop",
  "/category/",
  "/product/",
  "/blog",
  "/blog/",
  "/proofs",
  "/compare",
  "/gift-cards",
  "/product-request",
  "/order-tracking",
  "/about",
  "/legal",
  "/legal/",
  "/privacy",
  "/terms",
  "/llms.txt",
  "/llms-full.txt",
  "/feed.xml",
  "/feed.json",
  "/feed/meta.xml",
  "/sitemap.xml",
  "/manifest.webmanifest",
  "/_next/static/",
  "/images/",
  "/brands/",
];

export const PRIVATE_DISALLOW_PATHS = [
  "/admin",
  "/admin/",
  "/dashboard",
  "/dashboard/",
  "/staff",
  "/staff/",
  "/api/",
  "/auth/",
  "/login",
  "/register",
  "/account",
  "/account/",
  "/checkout",
  "/checkout/",
  "/cart",
  "/cart/",
  "/wallet",
  "/wallet/",
  "/order-success",
  "/payment/",
  "/gift/",
  "/unsubscribe",
  "/unsubscribe/",
];
