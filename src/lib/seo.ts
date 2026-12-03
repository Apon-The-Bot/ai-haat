import type { Product } from "@/types";
import { SUPPORT_PHONE_E164 } from "@/lib/contact";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXTAUTH_URL ||
  "https://aihaat.shop"
).replace(/\/$/, "");

/**
 * Safely serialize data into JSON-LD script payload.
 * Escapes `<`, `>`, and `&` to prevent `</script>` breakout and XSS vulnerabilities.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/**
 * Generates an absolute, clean canonical URL.
 */
export function getCanonicalUrl(pathname: string = ""): string {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const urlWithoutQuery = cleanPath.split("?")[0].split("#")[0];
  if (urlWithoutQuery === "/" || urlWithoutQuery === "") {
    return SITE_URL;
  }
  return `${SITE_URL}${urlWithoutQuery.replace(/\/$/, "")}`;
}

export function resolveAbsoluteAssetUrl(assetPath?: string | null): string {
  if (!assetPath) return `${SITE_URL}/images/og-image.png`;
  if (assetPath.startsWith("http://") || assetPath.startsWith("https://")) return assetPath;
  return `${SITE_URL}${assetPath.startsWith("/") ? "" : "/"}${assetPath}`;
}

export const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "AI Haat",
  alternateName: "এআই হাট",
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo.png`,
  email: "support@aihaat.shop",
  description:
    "AI Haat is a Bangladesh-focused marketplace for AI tools, software subscriptions, VPNs and digital products.",
  contactPoint: [
    {
      "@type": "ContactPoint",
      ...(SUPPORT_PHONE_E164 ? { telephone: SUPPORT_PHONE_E164 } : {}),
      email: "support@aihaat.shop",
      contactType: "customer service",
      availableLanguage: ["Bengali", "English"],
      areaServed: "BD",
    },
  ],
  address: {
    "@type": "PostalAddress",
    addressLocality: "Dhaka",
    addressCountry: "BD",
  },
  areaServed: {
    "@type": "Country",
    name: "Bangladesh",
  },
  knowsAbout: [
    "AI Tools",
    "Software Subscriptions",
    "Digital License Keys",
    "VPN Services",
    "bKash and Nagad Digital Commerce",
  ],
  sameAs: [
    "https://facebook.com/aihaat",
  ],
};

export const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "AI Haat",
  alternateName: "AI Haat Bangladesh",
  url: SITE_URL,
  inLanguage: ["bn-BD", "en-US"],
  publisher: {
    "@id": `${SITE_URL}/#organization`,
  },
  description:
    "Find AI tools, software subscriptions, VPNs and digital products in Bangladesh with local BDT payment options.",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildWebPageJsonLd(opts: {
  type?: string;
  name: string;
  url: string;
  description: string;
  breadcrumbs?: Array<{ name: string; url: string }>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": opts.type || "WebPage",
    name: opts.name,
    url: opts.url,
    description: opts.description,
    inLanguage: ["bn-BD", "en-US"],
    isPartOf: { "@id": `${SITE_URL}/#website` },
    ...(opts.breadcrumbs ? { breadcrumb: buildBreadcrumbJsonLd(opts.breadcrumbs) } : {}),
  };
}

export function buildProductListJsonLd(
  products: Product[],
  name: string,
  url: string,
  limit: number = 24
) {
  const items = products
    .filter((p) => p.slug && !p.slug.startsWith("test-"))
    .slice(0, limit);

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: items.length,
    itemListElement: items.map((p, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Product",
        name: p.name,
        url: `${SITE_URL}/product/${encodeURIComponent(p.slug)}`,
        description: p.shortDesc || undefined,
        offers: {
          "@type": "Offer",
          price: p.minPriceBDT,
          priceCurrency: "BDT",
          availability: p.inStock === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          url: `${SITE_URL}/product/${encodeURIComponent(p.slug)}`,
        },
      },
    })),
  };
}

/** FAQPage markup for questions that are answered visibly on the page. */
export function buildFaqPageJsonLd(items: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function buildHowToOrderJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "AI Haat থেকে ডিজিটাল প্রোডাক্ট অর্ডার করার সহজ নিয়ম",
    description: "AI Haat-এ bKash, Nagad বা Rocket দিয়ে ৩টি সহজ ধাপে ডিজিটাল সাবস্ক্রিপশন ও সফটওয়্যার অর্ডার করুন।",
    inLanguage: "bn-BD",
    totalTime: "PT15M",
    step: [
      {
        "@type": "HowToStep",
        position: 1,
        name: "পণ্য ও প্যাকেজ নির্বাচন",
        text: "পছন্দের সাবস্ক্রিপশন, সফটওয়্যার বা গেম টপ-আপ নির্বাচন করুন।",
        url: `${SITE_URL}/shop`,
      },
      {
        "@type": "HowToStep",
        position: 2,
        name: "সহজ পেমেন্ট",
        text: "বিকাশ, নগদ বা রকেটে কোনো অতিরিক্ত চার্জ ছাড়াই দ্রুত পেমেন্ট করুন।",
        url: `${SITE_URL}/shop`,
      },
      {
        "@type": "HowToStep",
        position: 3,
        name: "ইনস্ট্যান্ট ডেলিভারি",
        text: "পেমেন্টের ৫-১৫ মিনিটের মধ্যে হোয়াটসঅ্যাপ ও ইমেইলে ডেলিভারি বুঝে নিন।",
        url: `${SITE_URL}/order-tracking`,
      },
    ],
  };
}
