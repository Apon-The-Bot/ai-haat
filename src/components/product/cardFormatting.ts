import { Product, Variation } from "@/types";

const DURATION_LABELS_BN: Array<[RegExp, string]> = [
  [/^1\s*month$/i, "১ মাস"],
  [/^2\s*months?$/i, "২ মাস"],
  [/^3\s*months?$/i, "৩ মাস"],
  [/^6\s*months?$/i, "৬ মাস"],
  [/^(12\s*months?|1\s*year)$/i, "১ বছর"],
  [/^2\s*years?$/i, "২ বছর"],
  [/^lifetime$/i, "লাইফটাইম"],
  [/^7\s*days?$/i, "৭ দিন"],
  [/^14\s*days?$/i, "১৪ দিন"],
  [/^30\s*days?$/i, "৩০ দিন"],
];

export function splitProductTitle(name: string, shortDesc?: string) {
  const match = name.match(/^(.*?)\s*(\([^)]+\))\s*$/);
  if (match && match[1].trim().length > 0) {
    return { title: match[1].trim(), subtitle: match[2].trim() };
  }
  return { title: name, subtitle: shortDesc?.trim() || "" };
}

function shortenUnitLabel(raw: string): string {
  for (const [pattern, label] of DURATION_LABELS_BN) {
    if (pattern.test(raw)) return label;
  }
  if (/^lifetime/i.test(raw)) return "লাইফটাইম";
  if (/^combo:/i.test(raw)) return "কম্বো";
  const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, "").trim();
  const countMatch = cleaned.match(/^([\d,]+)\s*(Characters|Credits)$/i);
  if (countMatch) {
    const num = Number(countMatch[1].replace(/,/g, ""));
    const unit = countMatch[2].toLowerCase() === "credits" ? "ক্রেডিট" : "অক্ষর";
    if (!Number.isNaN(num)) {
      if (num >= 1000) {
        const compact = Number((num / 1000).toFixed(num % 1000 === 0 ? 0 : 1));
        return `${compact}K ${unit}`;
      }
      return `${num} ${unit}`;
    }
  }
  return raw;
}

const DURATION_LABELS_EN: Array<[RegExp, string]> = [
  [/^1\s*month$/i, "1M"],
  [/^2\s*months?$/i, "2M"],
  [/^3\s*months?$/i, "3M"],
  [/^6\s*months?$/i, "6M"],
  [/^(12\s*months?|1\s*year)$/i, "1Y"],
  [/^2\s*years?$/i, "2Y"],
  [/^lifetime/i, "Life"],
  [/^7\s*days?$/i, "7D"],
  [/^14\s*days?$/i, "14D"],
  [/^30\s*days?$/i, "30D"],
];

function shortenUnitLabelEn(raw: string): string {
  const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, "").trim();
  for (const [pattern, label] of DURATION_LABELS_EN) {
    if (pattern.test(cleaned)) return label;
  }
  if (/^combo:/i.test(cleaned)) return "Combo";
  const countMatch = cleaned.match(/^([\d,]+)\s*(Characters|Credits)$/i);
  if (countMatch) {
    const num = Number(countMatch[1].replace(/,/g, ""));
    if (!Number.isNaN(num)) {
      return num >= 1000 ? `${Number((num / 1000).toFixed(num % 1000 === 0 ? 0 : 1))}K` : `${num}`;
    }
  }
  return cleaned;
}

export function formatVariationLabel(variation: Variation, lang: "en" | "bn" = "bn"): string {
  const raw = (variation.duration || variation.name.split("-")[0] || variation.name).trim();
  return lang === "en" ? shortenUnitLabelEn(raw) : shortenUnitLabel(raw);
}

function getCollisionQualifier(variation: Variation): string {
  const parts = variation.name.split("-");
  const tail = (parts.slice(1).join("-") || variation.name).toLowerCase();
  if (/1\s*month/.test(tail)) return "১ম";
  if (/3\s*months?/.test(tail)) return "৩ম";
  if (/6\s*months?/.test(tail)) return "৬ম";
  if (/1\s*year|12\s*months?/.test(tail)) return "১ব";
  if (/personal|private\s*mail|own\s*mail|own\s*gmail/.test(tail)) return "মেইল";
  if (/shared/.test(tail)) return "শেয়ার্ড";
  if (/family/.test(tail)) return "ফ্যামিলি";
  if (/fresh/.test(tail)) return "ফ্রেশ";
  if (/team|workspace|seat/.test(tail)) return "টিম";
  if (/retail/.test(tail)) return "রিটেইল";
  if (/oem/.test(tail)) return "ওইএম";
  if (/basic|nitro\s*basic/.test(tail)) return "বেসিক";
  if (/boost/.test(tail)) return "বুস্ট";
  if (/private/.test(tail)) return "প্রাইভেট";
  if (/k-?12|edu|student/.test(tail)) return "এডু";
  if (/business|biz/.test(tail)) return "বিজনেস";
  if (/apple|ios/.test(tail)) return "অ্যাপল";
  const firstWord = tail.replace(/[^a-z0-9\u0980-\u09ff]+/gi, " ").trim().split(/\s+/)[0];
  return firstWord || "";
}

export function getVariationLabels(variations: Variation[], lang: "en" | "bn" = "bn"): string[] {
  const baseLabels = variations.map((v) => formatVariationLabel(v, lang));
  const counts = new Map<string, number>();
  for (const label of baseLabels) {
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  return variations.map((v, idx) => {
    const base = baseLabels[idx];
    if ((counts.get(base) || 0) <= 1) return base;
    if (lang === "en") {
      const tail = (v.name.split("-").slice(1).join("-") || v.name).toLowerCase();
      if (/1\s*month/.test(tail)) return `${base}·1M`;
      if (/3\s*months?/.test(tail)) return `${base}·3M`;
      if (/6\s*months?/.test(tail)) return `${base}·6M`;
      if (/1\s*year|12\s*months?/.test(tail)) return `${base}·1Y`;
      if (/personal|private\s*mail|own\s*mail|own\s*gmail/.test(tail)) return `${base}·Own`;
      if (/shared/.test(tail)) return `${base}·Sh`;
      if (/family/.test(tail)) return `${base}·Fam`;
      if (/fresh/.test(tail)) return `${base}·New`;
      if (/team|workspace|seat/.test(tail)) return `${base}·Tm`;
      if (/retail/.test(tail)) return `${base}·Key`;
      if (/oem/.test(tail)) return `${base}·OEM`;
      if (/private/.test(tail)) return `${base}·Private`;
      if (/k-?12|edu|student/.test(tail)) return `${base}·Edu`;
      if (/business|biz/.test(tail)) return `${base}·Biz`;
      if (/apple|ios/.test(tail)) return `${base}·Apple`;
      if (/gopay/.test(tail)) return `${base}·GoPay`;
      if (/invite/.test(tail)) return `${base}·Invite`;
      if (/coupon|code|cdk/.test(tail)) return `${base}·Code`;
      // Readable fallback: a whole word (capitalised, max 7 chars), never a 3-letter stub like "pri".
      const firstWord = tail.replace(/[^a-z0-9]+/gi, " ").trim().split(/\s+/)[0];
      return firstWord
        ? `${base}·${firstWord.charAt(0).toUpperCase()}${firstWord.slice(1, 7)}`
        : base;
    }
    const qualifier = getCollisionQualifier(v);
    if (!qualifier || qualifier.toLowerCase() === base.toLowerCase()) return base;
    return `${base}·${qualifier}`;
  });
}

/** Badge text on a card: the product's first category (the primary one), falling back to its badge. */
export function getPrimaryCategoryLabel(product: Product): string {
  return product.categories?.[0] || product.category || product.badge || "OFFER";
}

export function getAccessLabel(product: Product, variation?: Variation, lang: "en" | "bn" = "bn"): string {
  const haystack = `${variation?.name || ""} ${product.info?.deliveryType || ""}`.toLowerCase();
  if (/personal|private\s*mail|own\s*mail|own\s*gmail/.test(haystack)) return lang === "en" ? "Personal Mail" : "ব্যক্তিগত মেইল";
  if (/family/.test(haystack)) return lang === "en" ? "Family Invite" : "ফ্যামিলি ইনভাইট";
  if (/shared/.test(haystack)) return lang === "en" ? "Shared Profile" : "শেয়ার্ড প্রোফাইল";
  if (/team|workspace|seat/.test(haystack)) return lang === "en" ? "Team Access" : "টিম অ্যাক্সেস";
  if (/key|license|code|retail/.test(haystack)) return lang === "en" ? "Official Key" : "অফিশিয়াল কী";
  if (/1\s*device/.test(haystack)) return lang === "en" ? "1 Device" : "1 ডিভাইস";
  return lang === "en" ? "Verified" : "ভেরিফায়েড";
}

export function resolveCardPricing(product: Product, variation?: Variation) {
  const currentPrice =
    variation?.salePriceBDT ||
    variation?.priceBDT ||
    product.salePriceBDT ||
    product.minPriceBDT;
  const regularPrice =
    variation?.originalPriceBDT ||
    (variation?.regularPriceBDT && variation.regularPriceBDT > currentPrice
      ? variation.regularPriceBDT
      : 0) ||
    (product.regularPriceBDT && product.regularPriceBDT > currentPrice
      ? product.regularPriceBDT
      : 0);
  const origPrice =
    regularPrice > currentPrice
      ? regularPrice
      : product.maxPriceBDT > currentPrice
      ? product.maxPriceBDT
      : 0;
  const discountPercent =
    origPrice > currentPrice ? Math.round(((origPrice - currentPrice) / origPrice) * 100) : 0;

  return { currentPrice, origPrice, discountPercent };
}
