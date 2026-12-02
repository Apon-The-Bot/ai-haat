"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Product } from "@/types";
import { PRODUCTS as fallbackProducts } from "@/data/products";
import { requestCatalog } from "@/lib/commerce/catalog-request";
import { filterProductsByCategory, selectFeaturedProducts } from "@/lib/commerce/category-filter";

interface ProductsContextType {
  products: Product[];
  isLoading: boolean;
  refreshProducts: () => Promise<void>;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductsByCategory: (category: string) => Product[];
  getFeaturedProducts: () => Product[];
  getBestProducts: () => Product[];
}

const ProductsContext = createContext<ProductsContextType>({
  products: fallbackProducts,
  isLoading: false,
  refreshProducts: async () => {},
  getProductBySlug: () => undefined,
  getProductsByCategory: () => [],
  getFeaturedProducts: () => [],
  getBestProducts: () => [],
});

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(fallbackProducts);
  const [isLoading, setIsLoading] = useState(true);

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

  useEffect(() => {
    refreshProducts();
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

export function useProducts() {
  return useContext(ProductsContext);
}
