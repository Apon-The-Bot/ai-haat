import { getAllProducts } from "@/lib/products-db";
import { PRODUCTS } from "@/data/products";
import { getPublishedBlogs, type PublishedBlogItem } from "@/lib/blog/posts";
import { legalDocuments } from "@/lib/legal/documents";
import { SITE_URL } from "@/lib/seo";
import { SUPPORT_EMAIL, SUPPORT_PHONE_E164 } from "@/lib/contact";
import { categoryPath } from "@/lib/seo/categories";
import type { Product } from "@/types";

export async function loadSeoCatalogSnapshot(): Promise<{
  products: Product[];
  blogs: PublishedBlogItem[];
}> {
  let products: Product[] = [];
  try {
    const fetched = await getAllProducts();
    products = fetched.length > 0 ? fetched : PRODUCTS;
  } catch {
    products = PRODUCTS;
  }

  const publicProducts = products.filter(
    (p) => p.slug && !p.slug.startsWith("test-")
  );
  const blogs = await getPublishedBlogs();

  return { products: publicProducts, blogs };
}

export function buildLlmsTxtMarkdown(
  products: Product[],
  blogs: PublishedBlogItem[]
): string {
  const categoryStats = new Map<string, { count: number; minPrice: number }>();
  for (const p of products) {
    const cur = categoryStats.get(p.category) || {
      count: 0,
      minPrice: Number.POSITIVE_INFINITY,
    };
    cur.count += 1;
    if (p.minPriceBDT > 0 && p.minPriceBDT < cur.minPrice) {
      cur.minPrice = p.minPriceBDT;
    }
    categoryStats.set(p.category, cur);
  }

  const categoryLines = Array.from(categoryStats.entries()).map(([cat, info]) => {
    const startNote = Number.isFinite(info.minPrice) ? `Starting ৳${info.minPrice} BDT` : "See catalog";
    return `- [${cat}](${SITE_URL}${categoryPath(cat)}): ${info.count} active products (${startNote})`;
  });

  const productLines = products.map((p) => {
    const stockNote = p.inStock === false ? "Out of stock" : "In stock";
    const price = p.minPriceBDT ? `From ৳${p.minPriceBDT}` : "See page";
    return `- [${p.name}](${SITE_URL}/product/${encodeURIComponent(p.slug)}): ${p.category} | ${price} BDT | ${stockNote} — ${p.shortDesc}`;
  });

  const blogLines = blogs.map(
    (b) => `- [${b.title}](${SITE_URL}/blog/${encodeURIComponent(b.slug)}): ${b.excerpt}`
  );

  const legalLines = legalDocuments.map(
    (doc) => `- [${doc.titleEn}](${SITE_URL}/legal/${encodeURIComponent(doc.slug)}): ${doc.summaryBn}`
  );

  return [
    "# AI Haat",
    "",
    "> AI Haat (aihaat.shop) is a Bangladesh-focused digital commerce marketplace for AI subscriptions, software licenses, developer tools, VPNs, cloud storage, and OTT plans with local BDT payments (bKash, Nagad, Rocket, EPS) and fast digital fulfillment.",
    "",
    "## Store Facts",
    `- Canonical Site: ${SITE_URL}`,
    "- Country & Currency: Bangladesh (BDT ৳)",
    "- Payment Methods: bKash, Nagad, Rocket, EPS, Store Wallet",
    "- Support Email: support@aihaat.shop",
    "- Support Location: Dhaka, Bangladesh",
    "- Delivery Window: Typically 5 to 15 minutes via Digital Vault & Email (product-specific SLA on each product page)",
    "",
    "## Core Pages",
    `- [Homepage](${SITE_URL}): Featured digital upgrades, categories, and order workflow`,
    `- [Full Catalog](${SITE_URL}/shop): Browse all active AI tools, software keys, VPNs, and subscriptions`,
    `- [AI Tool Comparison](${SITE_URL}/compare): Side-by-side BDT pricing and feature comparison`,
    `- [Digital Gift Cards](${SITE_URL}/gift-cards): BDT digital vouchers for AI Haat`,
    `- [Verified Delivery Proofs & Reviews](${SITE_URL}/proofs): Customer delivery proofs and reviews`,
    `- [Order Tracking](${SITE_URL}/order-tracking): Track delivery status by Order ID or phone`,
    `- [Custom Product Request](${SITE_URL}/product-request): Request software or AI tools not yet listed`,
    `- [About AI Haat](${SITE_URL}/about): Store mission, support, and contact details`,
    "",
    "## Store Categories",
    ...categoryLines,
    "",
    "## Active Products",
    ...productLines,
    "",
    "## Guides & Blog",
    ...blogLines,
    "",
    "## Policies & Legal",
    `- [Legal Center](${SITE_URL}/legal): Index of customer policies and legal documents`,
    `- [Privacy Policy](${SITE_URL}/privacy): Data encryption and privacy protection policy`,
    `- [Terms & Conditions](${SITE_URL}/terms): Terms of service and replacement policy`,
    ...legalLines,
    "",
    "## Machine-Readable Feeds",
    `- [Full LLM Context](${SITE_URL}/llms-full.txt): Extended markdown catalog, variations, FAQs, and policy reference`,
    `- [XML Sitemap](${SITE_URL}/sitemap.xml): Canonical URL index`,
    `- [RSS 2.0 Feed](${SITE_URL}/feed.xml): Latest guides and catalog items`,
    `- [JSON Feed 1.1](${SITE_URL}/feed.json): Structured JSON feed of guides and products`,
  ].join("\n");
}

export function buildLlmsFullTxtMarkdown(
  products: Product[],
  blogs: PublishedBlogItem[]
): string {
  const productDetails = products.map((p) => {
    const variations = (p.variations || [])
      .map(
        (v) =>
          `  - ${v.name}: ৳${v.priceBDT} BDT (${v.inStock === false ? "Out of stock" : "Available"})${v.description ? ` — ${v.description}` : ""}`
      )
      .join("\n");
    const features = (p.features || []).slice(0, 6).map((f) => `  - ${f}`).join("\n");
    const specs = p.specifications
      ? Object.entries(p.specifications)
          .filter(([key, val]) => Boolean(key && !/^\d+$/.test(key.trim()) && val && val.trim()))
          .map(([key, val]) => `  - ${key}: ${val}`)
          .join("\n")
      : "";

    return [
      `### ${p.name}`,
      `- URL: ${SITE_URL}/product/${encodeURIComponent(p.slug)}`,
      `- Category: ${p.category}`,
      `- Starting Price: ৳${p.minPriceBDT} BDT (Max: ৳${p.maxPriceBDT} BDT)`,
      `- Availability: ${p.inStock === false ? "Out of stock" : "In stock"}`,
      `- Delivery: ${p.info?.deliveryTime || "5-15 minutes"} (${p.info?.deliveryType || "Email & Digital Vault"})`,
      `- Warranty: ${p.info?.warranty || "Replacement guarantee during validity"}`,
      `- Summary: ${p.shortDesc}`,
      p.descriptionEnglish ? `- Details: ${p.descriptionEnglish}` : "",
      specs ? `- Specifications:\n${specs}` : "",
      variations ? `- Plans & Pricing:\n${variations}` : "",
      features ? `- Highlights:\n${features}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  });

  const blogSummaries = blogs.map((b) =>
    [
      `### ${b.title}`,
      `- URL: ${SITE_URL}/blog/${encodeURIComponent(b.slug)}`,
      `- Category: ${b.category} | Date: ${b.date} | Read Time: ${b.readTime}`,
      `- Summary: ${b.excerpt}`,
    ].join("\n")
  );

  return [
    "# AI Haat — Full Context for Answer & Generative Search Engines",
    "",
    `Canonical Base URL: ${SITE_URL}`,
    "Primary Languages: Bengali (bn-BD), English (en-US)",
    "Primary Market: Bangladesh (BDT ৳)",
    "Payments Supported: bKash, Nagad, Rocket, EPS Gateway, AI Haat Wallet",
    `Customer Support: ${SUPPORT_EMAIL}${SUPPORT_PHONE_E164 ? ` | ${SUPPORT_PHONE_E164} (WhatsApp)` : ""} | Dhaka, Bangladesh`,
    "",
    "## Frequently Asked Buyer Questions (AEO Summary)",
    "1. **How can users in Bangladesh buy ChatGPT Plus, Canva Pro, or AI tools without an international credit card?**",
    `   Customers can order directly on ${SITE_URL}/shop and pay in BDT using bKash, Nagad, Rocket, or EPS without passport endorsement or dual-currency cards.`,
    "2. **How fast are orders delivered?**",
    "   Auto-stock and verified digital orders are typically delivered within 5 to 15 minutes to the customer's Digital Vault (/dashboard/keys) and registered email.",
    "3. **What warranty or replacement policy applies?**",
    "   Active subscriptions and license keys carry product-specific replacement coverage for the stated validity window as detailed on each product page and /legal/refund-policy.",
    "",
    "## Complete Product Catalog",
    ...productDetails,
    "",
    "## Published Guides & Comparisons",
    ...blogSummaries,
  ].join("\n\n");
}
