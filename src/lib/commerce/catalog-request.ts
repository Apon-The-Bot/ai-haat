import type { Product } from "@/types";

let pendingCatalog: Promise<Product[] | undefined> | undefined;

export function requestCatalog() {
  // Share simultaneous reads in this browser tab. Later reads fetch fresh data.
  // The API pages at 100 by default; the storefront needs the whole active catalog.
  pendingCatalog ??= fetch("/api/products?limit=1000")
    .then(async (response) => {
      if (!response.ok) return undefined;
      const data = await response.json();
      return data.success && Array.isArray(data.products)
        ? (data.products as Product[])
        : undefined;
    })
    .finally(() => {
      pendingCatalog = undefined;
    });
  return pendingCatalog;
}
