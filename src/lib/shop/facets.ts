import type { Product, Variation } from "@/types";
import { getAccessLabel, resolveCardPricing } from "@/components/product/cardFormatting";

/** Filter groups in the shop drawer, in display order. Options are normalised from free-text catalogue fields. */
export const FACET_KEYS = ["validity", "account", "delivery", "warranty"] as const;
export type FacetKey = (typeof FACET_KEYS)[number];
export type FacetSelection = Partial<Record<FacetKey, string[]>>;

export const FACET_LABELS: Record<FacetKey, string> = {
  validity: "মেয়াদ",
  account: "অ্যাকাউন্ট টাইপ",
  delivery: "ডেলিভারি",
  warranty: "গ্যারান্টি",
};

export const FACET_OPTIONS: Record<FacetKey, string[]> = {
  validity: ["১ মাস", "৩ মাস", "৬ মাস", "১ বছর", "২ বছর", "লাইফটাইম", "৩০ দিন বা কম"],
  account: ["ব্যক্তিগত মেইল", "ফ্যামিলি ইনভাইট", "শেয়ার্ড প্রোফাইল", "টিম অ্যাক্সেস", "অফিশিয়াল কী", "১ ডিভাইস", "ভেরিফায়েড"],
  delivery: ["তাৎক্ষণিক (অটো)", "ইমেইলে", "হোয়াটসঅ্যাপে", "মেসেঞ্জারে", "একটু সময় লাগে"],
  warranty: ["ফুল রিপ্লেসমেন্ট", "মেয়াদ পর্যন্ত", "রিফান্ড গ্যারান্টি", "সীমিত ওয়ারেন্টি"],
};

const VALIDITY_RULES: Array<[RegExp, string]> = [
  [/লাইফটাইম|lifetime/i, "লাইফটাইম"],
  [/২\s*বছর|2\s*years?|2\s*year/i, "২ বছর"],
  [/১\s*বছর|১২\s*মাস|12\s*months?|1\s*years?|1\s*year/i, "১ বছর"],
  [/৬\s*মাস|6\s*months?/i, "৬ মাস"],
  [/৩\s*মাস|3\s*months?/i, "৩ মাস"],
  [/১\s*মাস|1\s*months?|1\s*month/i, "১ মাস"],
  [/৩০\s*দিন|৭\s*দিন|১৪\s*দিন|30\s*days?|7\s*days?|14\s*days?/i, "৩০ দিন বা কম"],
];

function validityText(product: Product): string {
  const variationText = (product.variations || []).map((v) => `${v.name} ${v.duration || ""}`).join(" ");
  return `${product.info?.validity || ""} ${variationText}`;
}

function deliveryValues(product: Product): string[] {
  const text = `${product.info?.deliveryType || ""} ${product.deliveryMethod || ""}`;
  const out: string[] = [];
  if (/হোয়াটসঅ্যাপ|whatsapp/i.test(text)) out.push("হোয়াটসঅ্যাপে");
  if (/মেসেঞ্জার|messenger/i.test(text)) out.push("মেসেঞ্জারে");
  if (/ইমেইল|ইমেল|মেইল|email|mail|gmail/i.test(text)) out.push("ইমেইলে");
  if (/ম্যানুয়াল|manual|ঘণ্টা|hour|অপেক্ষা/i.test(text)) out.push("একটু সময় লাগে");
  if (/অটো|auto|ইনস্ট্যান্ট|instant|তাৎক্ষণিক|মিনিট|minute/i.test(text)) out.push("তাৎক্ষণিক (অটো)");
  return out;
}

function warrantyValues(product: Product): string[] {
  const text = product.info?.warranty || "";
  if (!text.trim()) return [];
  const out: string[] = [];
  if (/ফুল|full/i.test(text)) out.push("ফুল রিপ্লেসমেন্ট");
  if (/মেয়াদ|validity|period/i.test(text)) out.push("মেয়াদ পর্যন্ত");
  if (/১০০\s*%|100\s*%|রিফান্ড|refund/i.test(text)) out.push("রিফান্ড গ্যারান্টি");
  if (out.length === 0) out.push("সীমিত ওয়ারেন্টি");
  return out;
}

function accountValues(product: Product): string[] {
  const variations: Array<Variation | undefined> = [undefined, ...(product.variations || [])];
  const labels = variations.map((v) => getAccessLabel(product, v, "bn"));
  return Array.from(new Set(labels));
}

/** All normalised filter values a product carries. */
export function productFacetValues(product: Product): Record<FacetKey, string[]> {
  const validity = new Set<string>();
  for (const [rule, label] of VALIDITY_RULES) {
    if (rule.test(validityText(product))) validity.add(label);
  }
  return {
    validity: Array.from(validity),
    account: accountValues(product),
    delivery: deliveryValues(product),
    warranty: warrantyValues(product),
  };
}

export interface ExtraFilters {
  discountOnly: boolean;
  topRatedOnly: boolean;
}

/** Facets combine with AND across groups and OR within a group. */
export function matchesFacets(product: Product, selection: FacetSelection, extra: ExtraFilters): boolean {
  if (extra.topRatedOnly && (product.rating || 0) < 4) return false;
  if (extra.discountOnly) {
    const { currentPrice, origPrice } = resolveCardPricing(product, product.variations?.[0]);
    if (!(origPrice > currentPrice)) return false;
  }
  const values = productFacetValues(product);
  return FACET_KEYS.every((key) => {
    const wanted = selection[key];
    if (!wanted || wanted.length === 0) return true;
    return values[key].some((v) => wanted.includes(v));
  });
}

/** How many catalogue products carry each option (for the counts shown in the drawer). */
export function facetCounts(products: Product[]): Record<FacetKey, Record<string, number>> {
  const counts = {} as Record<FacetKey, Record<string, number>>;
  for (const key of FACET_KEYS) counts[key] = {};
  for (const product of products) {
    const values = productFacetValues(product);
    for (const key of FACET_KEYS) {
      for (const v of values[key]) counts[key][v] = (counts[key][v] || 0) + 1;
    }
  }
  return counts;
}
