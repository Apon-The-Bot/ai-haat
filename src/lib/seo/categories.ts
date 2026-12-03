import { CATEGORIES } from "@/data/products";

export interface CategoryLanding {
  /** Catalog category key used by the shop filter. */
  key: string;
  slug: string;
  /** Visible H1 (Bengali). */
  headingBn: string;
  /** Short intro under the H1 (Bengali). */
  introBn: string;
  /** English phrase used in the <title> and meta description. */
  titleEn: string;
}

export function categoryKeyToSlug(key: string): string {
  return key
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const COPY: Record<string, { headingBn: string; introBn: string; titleEn: string }> = {
  "Best Product": { headingBn: "সেরা ডিজিটাল প্রোডাক্ট", introBn: "AI Haat-এর বাছাই করা জনপ্রিয় ডিজিটাল প্রোডাক্ট, বিকাশ ও নগদে পেমেন্ট।", titleEn: "Best Digital Products" },
  "Best Selling": { headingBn: "সবচেয়ে বেশি বিক্রিত প্রোডাক্ট", introBn: "বাংলাদেশের ক্রেতারা যেসব সাবস্ক্রিপশন ও সফটওয়্যার সবচেয়ে বেশি কিনছেন।", titleEn: "Best Selling Digital Products" },
  "AI Tools": { headingBn: "এআই টুলস সাবস্ক্রিপশন", introBn: "ChatGPT, Claude, Gemini, Midjourney সহ এআই টুলস টাকায় কিনুন, বিকাশ ও নগদে পেমেন্ট।", titleEn: "AI Tools Subscriptions" },
  "Developer & Coding AI": { headingBn: "ডেভেলপার ও কোডিং এআই", introBn: "কোডিং অ্যাসিস্ট্যান্ট ও ডেভেলপার টুলসের সাবস্ক্রিপশন, টাকায় পেমেন্ট।", titleEn: "Developer & Coding AI Tools" },
  "Virtual Cards & Finance": { headingBn: "ভার্চুয়াল কার্ড ও ফাইন্যান্স", introBn: "অনলাইন পেমেন্টের জন্য ভার্চুয়াল কার্ড ও ফাইন্যান্স সার্ভিস।", titleEn: "Virtual Cards & Finance" },
  "Design & Creative": { headingBn: "ডিজাইন ও ক্রিয়েটিভ টুলস", introBn: "Canva, Adobe সহ ডিজাইন ও ক্রিয়েটিভ সফটওয়্যারের সাবস্ক্রিপশন।", titleEn: "Design & Creative Tools" },
  "Cloud Hosting & DevOps": { headingBn: "ক্লাউড হোস্টিং ও ডেভঅপস", introBn: "ক্লাউড হোস্টিং, সার্ভার ও ডেভঅপস সার্ভিস টাকায় কিনুন।", titleEn: "Cloud Hosting & DevOps" },
  "LLM APIs & AI Credits": { headingBn: "এলএলএম এপিআই ও এআই ক্রেডিট", introBn: "এআই এপিআই ক্রেডিট ও টোকেন প্যাকেজ, বিকাশ ও নগদে পেমেন্ট।", titleEn: "LLM API & AI Credits" },
  "Productivity & Business SaaS": { headingBn: "প্রোডাক্টিভিটি ও বিজনেস সফটওয়্যার", introBn: "অফিস, নোট, ম্যানেজমেন্ট ও বিজনেস সফটওয়্যারের সাবস্ক্রিপশন।", titleEn: "Productivity & Business SaaS" },
  "Software & PC Keys": { headingBn: "সফটওয়্যার ও পিসি লাইসেন্স কী", introBn: "Windows, Office সহ সফটওয়্যার লাইসেন্স কী টাকায় কিনুন।", titleEn: "Software & PC License Keys" },
  "Digital Accounts, Proxy & eSIM": { headingBn: "ডিজিটাল অ্যাকাউন্ট, প্রক্সি ও ই-সিম", introBn: "ডিজিটাল অ্যাকাউন্ট, প্রক্সি ও ই-সিম সার্ভিস।", titleEn: "Digital Accounts, Proxy & eSIM" },
  "VPN & Security": { headingBn: "ভিপিএন ও সিকিউরিটি", introBn: "NordVPN সহ ভিপিএন ও সিকিউরিটি সফটওয়্যারের সাবস্ক্রিপশন।", titleEn: "VPN & Security Subscriptions" },
  "Education & Learning": { headingBn: "এডুকেশন ও লার্নিং", introBn: "অনলাইন কোর্স ও লার্নিং প্ল্যাটফর্মের সাবস্ক্রিপশন।", titleEn: "Education & Learning Subscriptions" },
  "OTT & Streaming": { headingBn: "ওটিটি ও স্ট্রিমিং সাবস্ক্রিপশন", introBn: "মুভি, সিরিজ ও স্ট্রিমিং সার্ভিসের সাবস্ক্রিপশন টাকায়।", titleEn: "OTT & Streaming Subscriptions" },
  "Music & Audio": { headingBn: "মিউজিক ও অডিও", introBn: "মিউজিক স্ট্রিমিং ও অডিও টুলসের সাবস্ক্রিপশন।", titleEn: "Music & Audio Subscriptions" },
  "Gift Cards & Gaming": { headingBn: "গিফট কার্ড ও গেমিং", introBn: "গেমিং গিফট কার্ড ও টপ-আপ, বিকাশ ও নগদে পেমেন্ট।", titleEn: "Gift Cards & Gaming" },
};

export const CATEGORY_LANDINGS: CategoryLanding[] = CATEGORIES.filter((key) => key !== "All").map((key) => {
  const copy = COPY[key] || { headingBn: key, introBn: `${key} ক্যাটাগরির ডিজিটাল প্রোডাক্ট।`, titleEn: key };
  return { key, slug: categoryKeyToSlug(key), ...copy };
});

export function getCategoryLandingBySlug(slug: string): CategoryLanding | undefined {
  return CATEGORY_LANDINGS.find((c) => c.slug === slug);
}

export function getCategoryLandingByKey(key: string): CategoryLanding | undefined {
  return CATEGORY_LANDINGS.find((c) => c.key === key);
}

/** Path of the indexable landing page for a category key, falling back to the shop filter. */
export function categoryPath(key: string): string {
  const landing = getCategoryLandingByKey(key);
  return landing ? `/category/${landing.slug}` : `/shop?category=${encodeURIComponent(key)}`;
}
