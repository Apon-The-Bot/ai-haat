import type { Product } from "@/types";

const CATEGORY_ALIASES: Record<string, string[]> = {
  "Productivity & Business SaaS": ["Cloud Storage & Productivity"],
  "Cloud Storage & Productivity": ["Productivity & Business SaaS"],
  "OTT & Streaming": ["OTT Platform Subscription"],
  "OTT Platform Subscription": ["OTT & Streaming"],
};

export function filterProductsByCategory(products: Product[], category: string): Product[] {
  if (category === "All") return products;

  if (category === "Best Product") {
    const best = products.filter(
      (p) =>
        p.isBestProduct ||
        p.badge === "Best Product" ||
        (p.categories && p.categories.includes("Best Product"))
    );
    return best.length > 0 ? best : products.slice(0, 8);
  }

  if (category === "Best Selling") {
    const bestSelling = products.filter(
      (p) =>
        p.isBestSelling ||
        p.badge === "Best Selling" ||
        (p.categories && p.categories.includes("Best Selling"))
    );
    return bestSelling.length > 0 ? bestSelling : products.slice(0, 8);
  }

  const validNames = new Set([category, ...(CATEGORY_ALIASES[category] || [])]);
  return products.filter(
    (p) => validNames.has(p.category) || (p.categories && p.categories.some((c) => validNames.has(c)))
  );
}

export function selectFeaturedProducts(products: Product[]): Product[] {
  const featured = products.filter((p) => p.isFeatured);
  return featured.length > 0 ? featured : products.slice(0, 6);
}

const CATEGORY_INFERENCE_RULES: Array<[RegExp, string]> = [
  [/\b(proxy|esim|gmail|outlook|mail\s+account|amazon\s+account|v2ray)\b/i, "Digital Accounts, Proxy & eSIM"],
  [/\b(visa|mastercard|virtual\s*card|redotpay|bybit|pokepay|rizon|avalanche?|grey|mercury|stripe\s+atlas|tradingview)\b/i, "Virtual Cards & Finance"],
  [/\b(vpn|express\s*vpn|nord\s*vpn|surfshark|proton\s*vpn|hma|bitdefender|bidetfinder)\b/i, "VPN & Security"],
  [/\b(railway|render|n8n|resend|sentry|posthog|langsmith|arize|hosting|devops)\b/i, "Cloud Hosting & DevOps"],
  [/\b(api\s+credit|api\s+token|openrouter|deepseek|kimi|muse\s*ai|tokens?)\b/i, "LLM APIs & AI Credits"],
  [/\b(cursor|replit|lovable|warp|github|jetbrains|codex|jam\.dev)\b/i, "Developer & Coding AI"],
  [/\b(canva|figma|adobe|capcut|runway|mobbin|framer|picsart|supercut|autodesk|alight)\b/i, "Design & Creative"],
  [/\b(windows|office|microsoft\s*365|ilovepdf|pdf2go|textexpander|idm|license\s*key)\b/i, "Software & PC Keys"],
  [/\b(notion|airtable|linear|granola|intercom|ploy|zoom)\b/i, "Productivity & Business SaaS"],
  [/\b(coursera|edx|udemy|skillshare|duolingo|linkedin|scribd|readwise|wordwall|waking\s*up)\b/i, "Education & Learning"],
  [/\b(netflix|prime\s*video|youtube|apple\s*tv|crunchyroll|shahid)\b/i, "OTT & Streaming"],
  [/\b(spotify|apple\s*music|elevenreader|pocket\s*fm)\b/i, "Music & Audio"],
];

/** Infer canonical storefront category for auto-synced draft products. */
export function inferDraftCategory(name: string, rawCategory?: string | null): string {
  const haystack = `${name} ${rawCategory || ""}`.trim();
  for (const [pattern, category] of CATEGORY_INFERENCE_RULES) {
    if (pattern.test(haystack)) return category;
  }
  return "AI Tools";
}
