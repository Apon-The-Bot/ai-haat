"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { Product } from "@/types";
import { requestCatalog } from "@/lib/commerce/catalog-request";
import { filterProductsByCategory, selectFeaturedProducts } from "@/lib/commerce/category-filter";

// The full catalogue is loaded on demand (search, out-of-stock alternatives), not on
// every page load: pages render their own products on the server, and downloading the
// whole catalogue up front cost ~500 KB and seconds of main-thread time on mobile.

interface ProductsContextType {
  products: Product[];
  isLoading: boolean;
  /** Load the catalogue once; later calls are no-ops. */
  ensureProducts: () => void;
  refreshProducts: () => Promise<void>;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductsByCategory: (category: string) => Product[];
  getFeaturedProducts: () => Product[];
  getBestProducts: () => Product[];
}

const ProductsContext = createContext<ProductsContextType>({
  products: [],
  isLoading: false,
  ensureProducts: () => {},
  refreshProducts: async () => {},
  getProductBySlug: () => undefined,
  getProductsByCategory: () => [],
  getFeaturedProducts: () => [],
  getBestProducts: () => [],
});

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const requested = useRef(false);

  const refreshProducts = useCallback(async () => {
    try {
      setIsLoading(true);
      const catalog = await requestCatalog();
      if (catalog) setProducts(catalog);
    } catch (err) {
      console.error("[ProductsContext Error]:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const ensureProducts = useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    void refreshProducts();
  }, [refreshProducts]);

  const getProductBySlug = useCallback(
    (slug: string) => {
      const clean = slug.toLowerCase().trim();
      return products.find((p) => p.slug.toLowerCase() === clean || p.id.toLowerCase() === clean);
    },
    [products]
  );

  const getProductsByCategory = useCallback(
    (category: string) => filterProductsByCategory(products, category),
    [products]
  );

  const getFeaturedProducts = useCallback(
    () => selectFeaturedProducts(products),
    [products]
  );

  const getBestProducts = useCallback(() => {
    const best = products.filter(
      (p) => p.isBestProduct || p.isBestSelling || p.badge?.includes("Best")
    );
    return best.length > 0 ? best : products.slice(0, 8);
  }, [products]);

  return (
    <ProductsContext.Provider
      value={{
        products,
        isLoading,
        ensureProducts,
        refreshProducts,
        getProductBySlug,
        getProductsByCategory,
        getFeaturedProducts,
        getBestProducts,
      }}
    >
      {children}
    </ProductsContext.Provider>
  );
}

/** Pass `{ load: true }` when the component needs the catalogue as soon as it mounts. */
export function useProducts(options?: { load?: boolean }) {
  const ctx = useContext(ProductsContext);
  const load = options?.load === true;
  const { ensureProducts } = ctx;
  useEffect(() => {
    if (load) ensureProducts();
  }, [load, ensureProducts]);
  return ctx;
}
