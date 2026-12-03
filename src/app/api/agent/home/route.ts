import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/seo";
import { loadSeoCatalogSnapshot } from "@/lib/seo/geo-data";
import { SUPPORT_EMAIL } from "@/lib/contact";

export const dynamic = "force-dynamic";

/** Markdown version of the homepage, served to clients that send `Accept: text/markdown`. */
export async function GET() {
  const { products } = await loadSeoCatalogSnapshot();
  const lines: string[] = [
    "# AI Haat",
    "",
    "> AI tools, software subscriptions, VPN and digital products for work, learning and creating in Bangladesh. Pay in BDT (bKash, Nagad, Rocket) and get instant delivery.",
    "",
    "## Pages",
    "",
    `- [Shop](${SITE_URL}/shop): all digital products`,
    `- [Deals](${SITE_URL}/deals): products currently on sale`,
    `- [Guides](${SITE_URL}/blog): tutorials and buying guides`,
    `- [Order tracking](${SITE_URL}/order-tracking)`,
    `- [Contact](${SITE_URL}/contact): email ${SUPPORT_EMAIL}`,
    `- [About](${SITE_URL}/about)`,
    "",
    "## Products",
    "",
  ];
  for (const p of products.filter((x) => x.slug && x.inStock !== false).slice(0, 100)) {
    lines.push(`- [${p.name}](${SITE_URL}/product/${encodeURIComponent(p.slug)}): from BDT ${p.minPriceBDT}`);
  }
  lines.push("", `Full index: ${SITE_URL}/llms.txt`, "");
  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600",
      Vary: "Accept",
    },
  });
}
