import type { Product } from "@/types";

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

  return products.filter(
    (p) => p.category === category || (p.categories && p.categories.includes(category))
  );
}

export function selectFeaturedProducts(products: Product[]): Product[] {
  const featured = products.filter((p) => p.isFeatured);
  return featured.length > 0 ? featured : products.slice(0, 6);
}
