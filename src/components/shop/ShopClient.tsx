"use client";

import React, { useState, useMemo, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, RefreshCw, X, Sparkles, ChevronDown } from "@/components/animated-icons/lucide";
import { ShopFilterDrawer } from "@/components/shop/ShopFilterDrawer";
import { facetCounts, matchesFacets, type FacetKey, type FacetSelection } from "@/lib/shop/facets";
import { ProductCard } from "@/components/ProductCard";
import { PRODUCTS, CATEGORIES } from "@/data/products";
import { useCurrency } from "@/context/CurrencyContext";
import { trackViewItemList, trackSearch } from "@/lib/analytics/client";
import { sanitizeItem } from "@/lib/analytics/sanitize";
import { requestCatalog } from "@/lib/commerce/catalog-request";
import { filterProductsByCategory } from "@/lib/commerce/category-filter";
import { expandSearchTerms } from "@/lib/commerce/search-aliases";
import type { Product } from "@/types";
import { useLiveProducts } from "@/hooks/useLivePriceStock";

const PRICE_PRESETS = [
  { label: "All Prices", min: 0, max: Infinity },
  { label: "Under ৳300", min: 0, max: 300 },
  { label: "৳300 - ৳700", min: 300, max: 700 },
  { label: "৳700 - ৳1,500", min: 700, max: 1500 },
  { label: "৳1,500+", min: 1500, max: Infinity },
];

interface ShopClientProps {
  initialProducts?: Product[];
  initialCategory?: string;
  initialQuery?: string;
  /** Page H1; category landing pages pass their own. */
  heading?: string;
  /** Intro paragraph under the H1. */
  intro?: string;
}

function ShopSearchParamsSync({
  onSync,
}: {
  onSync: (category: string | null, query: string | null) => void;
}) {
  const searchParams = useSearchParams();
  useEffect(() => {
    onSync(searchParams?.get("category") ?? null, searchParams?.get("q") ?? null);
  }, [searchParams, onSync]);
  return null;
}

function ShopContent({
  initialProducts,
  initialCategory = "All",
  initialQuery = "",
  heading,
  intro,
}: ShopClientProps) {
  const router = useRouter();
  const { formatPrice } = useCurrency();
  const [baseProducts, setProducts] = useState<Product[]>(
    initialProducts && initialProducts.length > 0 ? initialProducts : PRODUCTS
  );
  // Live server price and stock overlaid on the catalog (polled while the tab is visible).
  const products = useLiveProducts(baseProducts);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || "All");
  const [searchQuery, setSearchQuery] = useState<string>(initialQuery || "");
  const [sortBy, setSortBy] = useState<string>("popular");
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [displayCount, setDisplayCount] = useState<number>(24);

  // Price filtering state
  const [selectedPresetIndex, setSelectedPresetIndex] = useState<number>(0);
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(5000);
  const [isPriceFilterOpen, setIsPriceFilterOpen] = useState<boolean>(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);
  const [facetSel, setFacetSel] = useState<FacetSelection>({});
  const [discountOnly, setDiscountOnly] = useState<boolean>(false);
  const [topRatedOnly, setTopRatedOnly] = useState<boolean>(false);
  const facetCountMap = useMemo(() => facetCounts(products), [products]);

  // Shelf links such as /shop?max=199 open the shop already filtered to that max price.
  useEffect(() => {
    const max = Number(new URLSearchParams(window.location.search).get("max"));
    if (Number.isFinite(max) && max > 0) {
      setSelectedPresetIndex(0);
      setMinPrice(0);
      setMaxPrice(max);
    }
  }, []);

  // Determine highest price in catalog
  const catalogMaxPrice = useMemo(() => {
    return products.reduce((max, p) => Math.max(max, p.maxPriceBDT, p.minPriceBDT), 3000);
  }, [products]);

  // Only when the server sent no catalog: load it in the browser. Otherwise the server list is
  // complete and useLiveProducts keeps its price and stock current.
  useEffect(() => {
    if (initialProducts && initialProducts.length > 0) return;
    requestCatalog()
      .then((catalog) => {
        if (catalog) setProducts(catalog);
      })
      .catch(() => {});
  }, [initialProducts]);

  const handleUrlSync = useCallback((cat: string | null, q: string | null) => {
    if (cat) setSelectedCategory(cat);
    if (q !== null) setSearchQuery(q);
  }, []);

  // Compute category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: products.length };
    for (const cat of CATEGORIES) {
      if (cat === "All") continue;
      counts[cat] = filterProductsByCategory(products, cat).length;
    }
    return counts;
  }, [products]);

  // Filter & Sort Products
  const filteredProducts = useMemo(() => {
    let result = [...products];

    // Category Filter
    if (selectedCategory && selectedCategory !== "All") {
      result = filterProductsByCategory(result, selectedCategory);
    }

    // Instant Search Query Filter
    if (searchQuery.trim()) {
      const terms = expandSearchTerms(searchQuery);
      result = result.filter((p) => {
        const name = p.name.toLowerCase();
        const cat = p.category.toLowerCase();
        const desc = p.shortDesc?.toLowerCase() || "";
        const feats = p.features?.map((f) => f.toLowerCase()) || [];
        return terms.some((q) => name.includes(q) || cat.includes(q) || desc.includes(q) || feats.some((f) => f.includes(q)));
      });
    }

    // In-stock only filter
    if (onlyInStock) {
      result = result.filter((p) => p.inStock !== false);
    }

    // Universal drawer filters (validity, account, delivery, warranty, discount, rating)
    result = result.filter((p) => matchesFacets(p, facetSel, { discountOnly, topRatedOnly }));

    // Price Range Filter
    const preset = PRICE_PRESETS[selectedPresetIndex];
    if (selectedPresetIndex !== 0) {
      result = result.filter((p) => {
        const prodPrice = p.minPriceBDT;
        return prodPrice >= preset.min && prodPrice <= preset.max;
      });
    } else if (minPrice > 0 || maxPrice < catalogMaxPrice) {
      result = result.filter((p) => {
        const prodPrice = p.minPriceBDT;
        return prodPrice >= minPrice && prodPrice <= maxPrice;
      });
    }

    // Sorting
    if (sortBy === "popular") {
      result.sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0));
    } else if (sortBy === "rating") {
      result.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === "price-low") {
      result.sort((a, b) => a.minPriceBDT - b.minPriceBDT);
    } else if (sortBy === "price-high") {
      result.sort((a, b) => b.minPriceBDT - a.minPriceBDT);
    } else if (sortBy === "newest") {
      result.reverse();
    }

    return result;
  }, [
    products,
    selectedCategory,
    searchQuery,
    selectedPresetIndex,
    minPrice,
    maxPrice,
    catalogMaxPrice,
    sortBy,
    onlyInStock,
    facetSel,
    discountOnly,
    topRatedOnly,
  ]);

  const visibleProducts = filteredProducts.slice(0, displayCount);
  const hasMore = displayCount < filteredProducts.length;

  // Analytics: Track view_item_list when visible products change
  const listTrackedRef = React.useRef<string>("");
  useEffect(() => {
    if (visibleProducts.length === 0) return;
    const listKey = `${selectedCategory}:${searchQuery}:${visibleProducts.length}`;
    if (listTrackedRef.current === listKey) return;
    listTrackedRef.current = listKey;
    try {
      const analyticsItems = visibleProducts.slice(0, 20).map((p, i) => sanitizeItem({
        id: p.id, name: p.name, category: p.category,
        price: p.minPriceBDT, quantity: 1, index: i,
        listId: "shop_catalog", listName: selectedCategory !== "All" ? selectedCategory : "Shop Catalog",
      }));
      trackViewItemList("shop_catalog", selectedCategory !== "All" ? selectedCategory : "Shop Catalog", analyticsItems);
    } catch {}
  }, [visibleProducts, selectedCategory, searchQuery]);

  // Analytics: Track search when query changes (debounced)
  const searchTimerRef = React.useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (!searchQuery.trim()) return;
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      try { trackSearch(searchQuery); } catch {}
    }, 1000); // 1s debounce to avoid firing on every keystroke
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, [searchQuery]);

  const handleResetFilters = () => {
    setSelectedCategory("All");
    setSearchQuery("");
    setSortBy("popular");
    setSelectedPresetIndex(0);
    setMinPrice(0);
    setMaxPrice(catalogMaxPrice);
    setDisplayCount(24);
    setFacetSel({});
    setDiscountOnly(false);
    setTopRatedOnly(false);
    setOnlyInStock(false);
    router.replace("/shop");
  };

  const toggleFacet = (key: FacetKey, option: string) => {
    setFacetSel((prev) => {
      const current = prev[key] || [];
      const next = current.includes(option) ? current.filter((o) => o !== option) : [...current, option];
      return { ...prev, [key]: next };
    });
    setDisplayCount(24);
  };

  const toggleDrawerFlag = (flag: "discountOnly" | "topRatedOnly" | "inStockOnly") => {
    if (flag === "discountOnly") setDiscountOnly((v) => !v);
    else if (flag === "topRatedOnly") setTopRatedOnly((v) => !v);
    else setOnlyInStock((v) => !v);
    setDisplayCount(24);
  };

  const drawerActiveCount =
    Object.values(facetSel).reduce((n, list) => n + (list?.length || 0), 0) +
    (discountOnly ? 1 : 0) +
    (topRatedOnly ? 1 : 0) +
    (onlyInStock ? 1 : 0) +
    (selectedPresetIndex !== 0 ? 1 : 0);

  const drawerPriceOptions = PRICE_PRESETS.slice(1).map((preset, i) => ({
    index: i + 1,
    label:
      preset.min === 0
        ? `${formatPrice(preset.max)} নিচে`
        : preset.max === Infinity
        ? `${formatPrice(preset.min)}+`
        : `${formatPrice(preset.min)}–${formatPrice(preset.max)}`,
  }));

  const handlePresetSelect = (index: number) => {
    setSelectedPresetIndex(index);
    const preset = PRICE_PRESETS[index];
    setMinPrice(preset.min);
    setMaxPrice(preset.max === Infinity ? catalogMaxPrice : preset.max);
  };

  const hasActiveFilters =
    drawerActiveCount > 0 ||
    selectedCategory !== "All" ||
    searchQuery.trim() !== "" ||
    selectedPresetIndex !== 0 ||
    minPrice > 0 ||
    maxPrice < catalogMaxPrice;

  return (
    <div className="w-full bg-[#F8FAFC] min-h-screen pb-20">
      <Suspense fallback={null}>
        <ShopSearchParamsSync onSync={handleUrlSync} />
      </Suspense>
      
      {/* 1. HERO BANNER & INSTANT SEARCH HEADER */}
      <div className="w-full bg-gradient-to-b from-[#FFF2E8] via-[#FFF9F5] to-[#F8FAFC] border-b border-[#E8E8EE] pt-8 sm:pt-12 pb-8 sm:pb-10">
        <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto text-center space-y-3">
          

          <h1 className="text-2xl sm:text-4xl font-black text-[#1A1D26] tracking-tight">
            {heading || "সব ডিজিটাল প্রোডাক্ট ও সাবস্ক্রিপশন"}
          </h1>

          <p className="text-xs sm:text-sm text-[#4B5563] max-w-xl mx-auto">
            {intro || "এআই টুলস, সফটওয়্যার লাইসেন্স, ভিপিএন, ওটিটি সাবস্ক্রিপশন ও ক্লাউড স্টোরেজ — ৫ মিনিটে ইনস্ট্যান্ট ডেলিভারি ও ফুল রিপ্লেসমেন্ট ওয়ারেন্টি।"}
          </p>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setOnlyInStock((v) => !v)}
              aria-pressed={onlyInStock}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${onlyInStock ? "border-[#FC5C03] bg-[#FFF2E8] text-[#FC5C03]" : "border-[#E8E8EE] bg-white text-[#4B5563]"}`}
            >
              {onlyInStock ? "✓ শুধু ইন-স্টক" : "শুধু ইন-স্টক দেখুন"}
            </button>
          </div>

          {/* Centered Instant Search Pill */}
          <div className="w-full max-w-[540px] mx-auto pt-2">
            <div className="relative flex items-center w-full bg-white rounded-2xl border border-[#E8E8EE] shadow-sm focus-within:border-[#FC5C03] focus-within:ring-2 focus-within:ring-[#FC5C03]/15 transition-all">
              <Search className="w-4 h-4 text-[#7A8190] ml-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="প্রোডাক্ট নাম, ক্যাটাগরি বা টুল সার্চ করুন (যেমন: ChatGPT, Canva, VPN, ভিপিএন)..."
                className="min-w-0 w-full py-3 pl-2.5 pr-3 bg-transparent text-xs sm:text-sm text-[#1A1D26] placeholder-[#7A8190] outline-none focus:outline-none focus-visible:outline-none rounded-2xl"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mr-3 px-2 py-1 text-xs font-bold text-gray-400 hover:text-[#FC5C03] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

        </div>
      </div>

      <ShopFilterDrawer
        open={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        selection={facetSel}
        counts={facetCountMap}
        onToggle={toggleFacet}
        discountOnly={discountOnly}
        topRatedOnly={topRatedOnly}
        inStockOnly={onlyInStock}
        onToggleFlag={toggleDrawerFlag}
        priceIndex={selectedPresetIndex}
        priceOptions={drawerPriceOptions}
        onPriceSelect={(idx) => {
          handlePresetSelect(idx);
          setDisplayCount(24);
        }}
        resultCount={filteredProducts.length}
        activeCount={drawerActiveCount}
        onReset={handleResetFilters}
      />

      {/* 2. STICKY CATEGORY FILTER BAR */}
      <div className="bg-white border-b border-[#E8E8EE] sticky top-[64px] sm:top-[68px] z-30 shadow-2xs">
        <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto py-2.5">
          
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
            {/* Filter Label */}
            <button
              type="button"
              onClick={() => setIsFilterDrawerOpen(true)}
              aria-haspopup="dialog"
              className="relative flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-[#FFF2E8] rounded-full text-xs font-bold text-[#1A1D26] shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#FC5C03]" />
              <span>ফিল্টার</span>
              {drawerActiveCount > 0 && (
                <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FC5C03] px-1 text-[10px] font-bold text-white">
                  {drawerActiveCount}
                </span>
              )}
            </button>

            {/* Category Pills */}
            {CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat;
              const count = categoryCounts[cat] ?? 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 text-xs font-bold rounded-full transition-all shrink-0 whitespace-nowrap flex items-center gap-1.5 ${
                    isActive
                      ? "bg-[#FC5C03] text-white shadow-xs"
                      : "bg-[#F3F4F6] text-[#7A8190] hover:text-[#1A1D26] hover:bg-[#FFF2E8]"
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-gray-200/80 text-gray-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

        </div>
      </div>

      {/* 3. TOOLBAR: PRICE PRESETS, COUNT, SORTING, ACTIVE FILTER CHIPS */}
      <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto pt-6 pb-4 space-y-3">
        
        {/* One-line toolbar: scrollable price chips on the left, count and sort on the right. */}
        <div className="flex items-center gap-2 rounded-2xl border border-[#E8E8EE] bg-white p-2 shadow-2xs sm:p-2.5">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain">
            {PRICE_PRESETS.map((preset, idx) => {
              const isSelected = selectedPresetIndex === idx;
              const label =
                preset.min === 0 && preset.max === Infinity
                  ? "সব দাম"
                  : preset.min === 0
                  ? `${formatPrice(preset.max)} নিচে`
                  : preset.max === Infinity
                  ? `${formatPrice(preset.min)}+`
                  : `${formatPrice(preset.min)}–${formatPrice(preset.max)}`;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePresetSelect(idx)}
                  aria-pressed={isSelected}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                    isSelected ? "bg-[#1A1D26] text-white" : "text-[#4B5563] hover:bg-gray-100"
                  }`}
                >
                  {label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsPriceFilterOpen(!isPriceFilterOpen)}
              aria-expanded={isPriceFilterOpen}
              className={`flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                isPriceFilterOpen ? "bg-[#FFF2E8] text-[#FC5C03]" : "text-[#FC5C03] hover:bg-[#FFF2E8]"
              }`}
            >
              <span>কাস্টম</span>
              <ChevronDown className={`h-3 w-3 transition-transform ${isPriceFilterOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-2 border-l border-[#E8E8EE] pl-2">
            <span className="text-[11px] font-semibold tabular-nums text-[#7A8190]">
              {filteredProducts.length} টি
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
              className="max-w-[110px] truncate bg-transparent text-xs font-bold text-[#1A1D26] focus:outline-none cursor-pointer"
            >
              <option value="popular">জনপ্রিয়</option>
              <option value="rating">রেটিং</option>
              <option value="price-low">দাম ↑</option>
              <option value="price-high">দাম ↓</option>
              <option value="newest">নতুন</option>
            </select>
          </div>
        </div>

        {/* Custom Price Range Slider Drawer (Collapsible) */}
        {isPriceFilterOpen && (
          <div className="bg-white p-4 rounded-2xl border border-[#E8E8EE] shadow-2xs space-y-3 animate-in fade-in duration-150">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs font-bold text-[#1A1D26]">
                কাস্টম প্রাইস রেঞ্জ স্লাইডার: {formatPrice(minPrice)} - {formatPrice(maxPrice)}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={maxPrice}
                  value={minPrice}
                  onChange={(e) => {
                    setMinPrice(Number(e.target.value) || 0);
                    setSelectedPresetIndex(0);
                  }}
                  placeholder="Min ৳"
                  className="w-24 p-1.5 text-xs font-bold border border-gray-200 rounded-lg text-center"
                />
                <span className="text-gray-400 text-xs">থেকে</span>
                <input
                  type="number"
                  min={minPrice}
                  max={10000}
                  value={maxPrice}
                  onChange={(e) => {
                    setMaxPrice(Number(e.target.value) || 0);
                    setSelectedPresetIndex(0);
                  }}
                  placeholder="Max ৳"
                  className="w-24 p-1.5 text-xs font-bold border border-gray-200 rounded-lg text-center"
                />
              </div>
            </div>

            {/* Slider bar */}
            <input
              type="range"
              min={0}
              max={catalogMaxPrice}
              step={50}
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(Number(e.target.value));
                setSelectedPresetIndex(0);
              }}
              className="w-full accent-[#FC5C03] cursor-pointer"
            />
          </div>
        )}

        {/* Active Filter Tags */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 flex-wrap pt-1 text-xs">
            <span className="text-gray-500 font-semibold">ফিল্টার চালু:</span>
            {selectedCategory !== "All" && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FFF2E8] text-[#FC5C03] rounded-lg font-bold border border-[#FC5C03]/20">
                <span>{selectedCategory}</span>
                <button
                  onClick={() => setSelectedCategory("All")}
                  className="hover:text-black"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {searchQuery.trim() !== "" && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-[#1A1D26] rounded-lg font-bold">
                <span>&ldquo;{searchQuery}&rdquo;</span>
                <button onClick={() => setSearchQuery("")} className="hover:text-red-500">
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedPresetIndex !== 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-gray-100 text-[#1A1D26] rounded-lg font-bold">
                <span>{PRICE_PRESETS[selectedPresetIndex].label}</span>
                <button
                  onClick={() => handlePresetSelect(0)}
                  className="hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              onClick={handleResetFilters}
              className="text-xs font-bold text-red-600 hover:underline ml-auto flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>রিসেট করুন</span>
            </button>
          </div>
        )}

      </div>

      {/* 4. PRODUCT GRID */}
      <div className="max-w-[1500px] w-[calc(100%-24px)] md:w-[calc(100%-40px)] lg:w-[calc(100%-48px)] mx-auto">
        {visibleProducts.length > 0 ? (
          <div className="grid grid-cols-2 min-[330px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 sm:gap-3.5 lg:gap-4">
            {visibleProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="py-20 text-center bg-white rounded-3xl border border-dashed border-[#E8E8EE] my-6 p-8 shadow-2xs space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#FFF2E8] text-[#FC5C03] flex items-center justify-center mx-auto">
              <Search className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#1A1D26]">
                কোনো প্রোডাক্ট পাওয়া যায়নি
              </h3>
              <p className="text-xs text-[#7A8190] max-w-sm mx-auto mt-1">
                অন্য কোনো কি-ওয়ার্ড দিয়ে সার্চ করুন অথবা ফিল্টারগুলো রিসেট করুন।
              </p>
            </div>
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ফিল্টার রিসেট করুন</span>
            </button>
          </div>
        )}

        {/* Load More Button */}
        {hasMore && (
          <div className="pt-10 text-center">
            <button
              onClick={() => setDisplayCount((prev) => prev + 12)}
              className="px-6 py-3 bg-white hover:bg-[#FFF2E8] text-[#1A1D26] hover:text-[#FC5C03] border border-[#E8E8EE] hover:border-[#FC5C03]/50 text-xs font-bold rounded-xl shadow-2xs hover:shadow-xs transition-all cursor-pointer"
            >
              আরও প্রোডাক্ট লোড করুন ({filteredProducts.length - displayCount} বাকি)
            </button>
          </div>
        )}
      </div>

    </div>
  );
}

export function ShopClient(props: ShopClientProps) {
  return <ShopContent {...props} />;
}
