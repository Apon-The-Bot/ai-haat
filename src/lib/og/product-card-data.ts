import { prisma } from "@/lib/prisma";
import { resolveProductConfiguration } from "@/lib/commerce/resolver";
import { resolvePublicFeedImageUrl } from "@/lib/seo/meta-feed";
import { ogVersion, type OgCardInput } from "@/lib/og/og-card";

// Single source for the OG card data and version hash. The product page (og:image ?v=)
// and the image route (cache key, ETag) both call this, so their hashes always match.

export interface ProductCardData {
  input: OgCardInput;
  version: string;
}

export async function loadProductCardData(slug: string): Promise<ProductCardData | null> {
  const product = await prisma.product.findFirst({
    where: { slug, status: "ACTIVE", visibility: "PUBLIC", archivedAt: null },
    include: { variations: { orderBy: { sortOrder: "asc" } } },
  });
  if (!product) return null;

  const resolved = resolveProductConfiguration(product, null);
  const hasDiscount = resolved.salePriceBDT !== null && resolved.salePriceBDT > 0 &&
    resolved.salePriceBDT < resolved.regularPriceBDT;
  const price = hasDiscount ? resolved.salePriceBDT! : resolved.regularPriceBDT;
  const priceBDT = Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null;
  const regularPriceBDT = hasDiscount ? resolved.regularPriceBDT : null;

  const instant = product.fulfillmentType === "AUTO_STOCK" || (product.deliverySla || "").toLowerCase().includes("instant");
  const inStock = product.variations.length > 0
    ? product.variations.some((v) => v.inStock)
    : product.inStock !== false;
  const status: OgCardInput["status"] = !inStock ? "out_of_stock" : instant ? "instant" : "in_stock";
  const imageUrl = resolvePublicFeedImageUrl(product.image);

  return {
    input: { title: product.name, priceBDT, regularPriceBDT, status, imageUrl },
    version: ogVersion([product.name, imageUrl, priceBDT, regularPriceBDT, status, instant ? "instant" : "manual", product.updatedAt]),
  };
}
