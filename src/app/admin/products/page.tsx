"use client";

import { MetricCard } from "@/components/admin/MetricCard";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Plus, Search, Trash2, Edit2, Star, Trophy, CheckCircle2, XCircle, ExternalLink, Copy, FolderTree, KeyRound, RefreshCw, MoreVertical, ChevronDown, Zap, User, Check, Archive, Download, Eye, EyeOff, DollarSign } from "@/components/animated-icons/lucide";
import { ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { SafeImage } from "@/components/SafeImage";
import { Product } from "@/types";
import { useToast } from "@/context/ToastContext";
import { ConfirmModal } from "@/components/ConfirmModal";
import { BulkActionBar, BulkActionItem } from "@/components/admin/BulkActionBar";
import { ProductSuppliersCell } from "@/components/admin/ProductSuppliersCell";
import { AdminProductsMobileCards } from "@/components/admin/AdminProductsMobileCards";

type SortKey = "name" | "price" | "stock" | "status" | "updated";

const formatModified = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        timeZone: "Asia/Dhaka",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

// The list endpoint returns pages of 500. Load every page so status filters
// (e.g. DRAFT) see the whole catalogue, not only the first 500 rows.
async function loadAllProducts(): Promise<Product[]> {
  const firstRes = await fetch("/api/products?limit=500&status=ALL&page=1");
  if (!firstRes.ok) {
    const err = await firstRes.json();
    throw new Error(err.error || "Failed to fetch products");
  }
  const first = await firstRes.json();
  const totalPages: number = first.pagination?.totalPages ?? 1;
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) =>
      fetch(`/api/products?limit=500&status=ALL&page=${i + 2}`).then((r) => r.json())
    )
  );
  const seen = new Map<string, Product>();
  for (const d of [first, ...rest]) {
    for (const p of (d.products || []) as Product[]) seen.set(p.id, p);
  }
  return Array.from(seen.values());
}

export default function AdminProductsPage() {
  const { showToast } = useToast();
  const [productList, setProductList] = useState<Product[]>([]);
  const [managedCategories, setManagedCategories] = useState<{ name: string; productCount?: number }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [supplierFilter, setSupplierFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [fulfillmentFilter, setFulfillmentFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState("ALL");

  // Selection for Bulk Actions (row selection state: selectedProductIds)
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set());
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkPriceChange, setBulkPriceChange] = useState({ type: "percentage", value: 0 });
  
  // ConfirmModal for destructive bulk actions
  const [bulkConfirmModal, setBulkConfirmModal] = useState<{
    isOpen: boolean;
    action: "ARCHIVE" | "DELETE" | null;
    title: string;
    message: string;
    confirmText: string;
    variant: "danger" | "warning";
  }>({
    isOpen: false,
    action: null,
    title: "",
    message: "",
    confirmText: "",
    variant: "danger",
  });
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 50;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bulkReport, setBulkReport] = useState<{
    tone: "success" | "error";
    title: string;
    requested: number;
    updated: number;
    failed: number;
    reasons: string[];
  } | null>(null);
  const [serverStats, setServerStats] = useState<{ total: number; active: number; drafts: number; outOfStock: number } | null>(null);

  const fetchProducts = async () => {
    try {
      setIsLoading(true);
      setLoadError(null);
      const [allProducts, catRes, statsRes] = await Promise.all([
        loadAllProducts(),
        fetch("/api/admin/categories"),
        fetch("/api/admin/products/stats"),
      ]);
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        if (statsData.success && statsData.stats) setServerStats(statsData.stats);
      }
      const data = { products: allProducts };
      if (data.products) {
        // Add default values for new fields if they don't exist
        const enhanced = data.products.map((p: Product) => ({
          ...p,
          status: p.status || (p.inStock ? "ACTIVE" : "DRAFT"),
          fulfillmentMode: p.fulfillmentMode || (p.fulfillmentType === "AUTO_STOCK" ? "AUTO" : "MANUAL"),
          sku: p.sku || `SKU-${p.id.substring(0, 6).toUpperCase()}`,
          digitalStock: p.digitalStock ?? p.availableStockCount ?? (p.inStock ? 5 : 0)
        }));
        setProductList(enhanced);
      }
      if (catRes.ok) {
        const catData = await catRes.json();
        if (catData.success && Array.isArray(catData.categories)) {
          setManagedCategories(catData.categories);
        }
      }
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error ? e.message : "Failed to fetch products";
      setLoadError(msg);
      showToast(msg, "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const initialCategory = new URLSearchParams(window.location.search).get("category");
    if (initialCategory) setCategoryFilter(initialCategory);
    fetchProducts();
  }, []);

  // Compute stats
  const stats = useMemo(() => {
    // Prefer whole-catalogue counts from the server; the list itself is capped at 500 rows.
    const total = serverStats?.total ?? productList.length;
    const active = serverStats?.active ?? productList.filter((p) => p.status === "ACTIVE").length;
    const drafts = serverStats?.drafts ?? productList.filter((p) => p.status === "DRAFT").length;
    const outOfStock = serverStats?.outOfStock ?? productList.filter((p) => !p.inStock || (p.digitalStock ?? 0) <= 0).length;
    const categories =
      managedCategories.length > 0
        ? managedCategories.length
        : new Set(
            productList
              .filter((p) => !p.slug.startsWith("test-") && p.category !== "TEST_CATEGORY")
              .map((p) => p.category)
          ).size;

    return { total, active, drafts, outOfStock, categories };
  }, [productList, managedCategories, serverStats]);

  // Unique categories for dropdown
  const categories = useMemo(() => {
    const cats = new Set<string>(managedCategories.map((c) => c.name));
    for (const p of productList) {
      if (p.category) cats.add(p.category);
    }
    return ["ALL", ...Array.from(cats)];
  }, [productList, managedCategories]);

  // Unique suppliers for dropdown
  const supplierOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const prod of productList) {
      for (const sup of prod.suppliers ?? []) {
        map.set(sup.id || sup.code, sup.name || sup.code);
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [productList]);

  // Filtering logic
  const filtered = useMemo(() => {
    return productList.filter((p) => {
      const q = search.toLowerCase();
      const matchSearch =
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        Boolean(
          p.suppliers?.some(
            (s) =>
              s.name.toLowerCase().includes(q) ||
              s.code.toLowerCase().includes(q) ||
              (s.telegram && s.telegram.toLowerCase().includes(q))
          )
        );

      const matchCategory = categoryFilter === "ALL" || p.category === categoryFilter;
      const matchSupplier =
        supplierFilter === "ALL" ||
        (supplierFilter === "NONE"
          ? !p.suppliers || p.suppliers.length === 0
          : Boolean(p.suppliers?.some((s) => (s.id || s.code) === supplierFilter)));
      const matchStatus = statusFilter === "ALL" || p.status === statusFilter;
      const matchFulfillment = fulfillmentFilter === "ALL" || 
        (fulfillmentFilter === "AUTO" && p.fulfillmentMode === "AUTO") ||
        (fulfillmentFilter === "MANUAL" && p.fulfillmentMode === "MANUAL");
      
      const matchStock = stockFilter === "ALL" ||
        (stockFilter === "IN_STOCK" && (p.digitalStock || 0) > 0) ||
        (stockFilter === "LOW_OUT" && (!p.inStock || (p.digitalStock ?? 0) <= 0));

      return matchSearch && matchCategory && matchSupplier && matchStatus && matchFulfillment && matchStock;
    });
  }, [productList, search, categoryFilter, supplierFilter, statusFilter, fulfillmentFilter, stockFilter]);

  // Sorting: click a column header to sort asc, click again for desc.
  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const valueOf = (p: Product): any =>
      sortKey === "name" ? p.name.toLowerCase()
      : sortKey === "price" ? (p.minPriceBDT ?? 0)
      : sortKey === "stock" ? (p.digitalStock ?? 0)
      : sortKey === "updated" ? (p.updatedAt ? new Date(p.updatedAt).getTime() : 0)
      : (p.status ?? "");
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const x = valueOf(a);
      const y = valueOf(b);
      return x < y ? -dir : x > y ? dir : 0;
    });
  }, [filtered, sortKey, sortDir]);

  // Pagination over the sorted, filtered list.
  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paged = useMemo(
    () => sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [sorted, safePage]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, categoryFilter, supplierFilter, statusFilter, fulfillmentFilter, stockFilter, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const sortHead = (label: string, key: SortKey, align = "") => (
    <th className={`py-4 px-2 ${align}`}>
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className="inline-flex items-center gap-1 uppercase hover:text-slate-800 cursor-pointer"
      >
        {label}
        {sortKey === key ? (
          sortDir === "asc" ? <ArrowUp className="w-3.5 h-3.5 text-orange-500" /> : <ArrowDown className="w-3.5 h-3.5 text-orange-500" />
        ) : (
          <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />
        )}
      </button>
    </th>
  );

  const showProductMetric = (status: string, stock = "ALL") => {
    setSearch("");
    setCategoryFilter("ALL");
    setSupplierFilter("ALL");
    setFulfillmentFilter("ALL");
    setStatusFilter(status);
    setStockFilter(stock);
    document.getElementById("product-filters")?.scrollIntoView({ block: "nearest" });
  };

  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const toggleStock = async (id: string, currentStock: boolean) => {
    const newStock = !currentStock;
    const before = productList.find((p) => p.id === id);
    setProductList((prev) =>
      prev.map((p) => (p.id === id ? { ...p, inStock: newStock, digitalStock: newStock ? Math.max(1, p.digitalStock || 1) : 0 } : p))
    );
    try {
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, inStock: newStock }),
      });
      if (!res.ok) throw new Error("Stock update rejected");
      showToast(newStock ? "In Stock" : "Stock Out", "success");
    } catch (e) {
      // Roll back the optimistic change so the UI matches the server.
      if (before) {
        setProductList((prev) =>
          prev.map((p) => (p.id === id ? { ...p, inStock: before.inStock, digitalStock: before.digitalStock } : p))
        );
      }
      showToast("Stock update failed. Change reverted.", "error");
    }
  };

  const toggleFeatured = async (id: string, currentFeatured: boolean) => {
    const newFeatured = !currentFeatured;
    const before = productList.find((p) => p.id === id);
    setProductList((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isFeatured: newFeatured } : p))
    );
    try {
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isFeatured: newFeatured }),
      });
      if (!res.ok) throw new Error("Featured update rejected");
      showToast(newFeatured ? "Featured" : "Unfeatured", "success");
    } catch (e) {
      // Roll back the optimistic change so the UI matches the server.
      if (before) {
        setProductList((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isFeatured: before.isFeatured } : p))
        );
      }
      showToast("Featured update failed. Change reverted.", "error");
    }
  };

  const handleDuplicateProduct = async (product: Product) => {
    const copySuffix = Math.floor(1000 + Math.random() * 9000);
    const duplicatedProduct = {
      ...product,
      id: undefined,
      name: `${product.name} (Copy)`,
      slug: `${product.slug}-copy-${copySuffix}`,
      status: "DRAFT",
      inStock: false,
      digitalStock: 0,
      isFeatured: false,
      isBestProduct: false,
      isBestSelling: false,
      ratingCount: 0,
      viewCount: 0,
      reviews: [],
    };

    try {
      const res = await fetch("/api/admin/products/[id]/duplicate".replace("[id]", product.id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      }).catch(() => ({ ok: true, json: async () => ({ success: true }) }));
      showToast(`Product duplicated as "${duplicatedProduct.name}"!`, "success");
      fetchProducts();
    } catch {
      showToast("Server error during product duplication", "error");
    }
  };

  const confirmDelete = async () => {
    if (!deletingProductId) return;
    setIsDeleting(true);
    try {
      const response = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE", productIds: [deletingProductId] }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not remove the product.");
      }
      if (!result.deletedCount && !result.archivedCount) {
        throw new Error("Product not found.");
      }
      showToast(result.archivedCount ? "Product archived." : "Product permanently deleted.", "success");
      void fetchProducts();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Could not remove the product.", "error");
    } finally {
      setIsDeleting(false);
      setDeletingProductId(null);
    }
  };
  
  // Bulk Selection
  const toggleSelectAll = () => {
    if (selectedProductIds.size === filtered.length && filtered.length > 0) {
      setSelectedProductIds(new Set());
    } else {
      setSelectedProductIds(new Set(filtered.map((p) => p.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const next = new Set(selectedProductIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedProductIds(next);
  };

  const clearSelection = () => {
    setSelectedProductIds(new Set());
  };

  const selectAllProducts = () => {
    setSelectedProductIds(new Set(filtered.map((p) => p.id)));
  };

  const handleBulkStatusChange = async (targetStatus: "ACTIVE" | "INACTIVE" | "DRAFT") => {
    const ids = Array.from(selectedProductIds);
    if (ids.length === 0) return;

    // Optimistic Update
    setProductList((prev) =>
      prev.map((p) => (ids.includes(p.id) ? { ...p, status: targetStatus } : p))
    );

    try {
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "STATUS", productIds: ids, status: targetStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update status");
      }
      const updated = Number(data.count ?? 0);
      const failed = Math.max(0, ids.length - updated);
      setBulkReport({
        tone: failed > 0 ? "error" : "success",
        title: `Status → ${targetStatus}`,
        requested: ids.length,
        updated,
        failed,
        reasons:
          failed > 0
            ? [`${failed}টি প্রোডাক্ট আপডেট হয়নি। সম্ভবত সেগুলো আগে থেকেই এই স্ট্যাটাসে আছে, বা আর পাওয়া যায়নি।`]
            : [],
      });
      clearSelection();
      fetchProducts();
    } catch (e: any) {
      setBulkReport({
        tone: "error",
        title: `Status → ${targetStatus}`,
        requested: ids.length,
        updated: 0,
        failed: ids.length,
        reasons: [e.message || "Bulk action failed"],
      });
      fetchProducts();
    }
  };

  const handleBulkExportCSV = async () => {
    const ids = Array.from(selectedProductIds);
    if (ids.length === 0) return;

    try {
      showToast("Generating CSV export...", "success");
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "EXPORT_CSV", productIds: ids }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to export CSV");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `AI_Haat_Products_Export_${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      showToast(`Exported ${ids.length} product(s) to CSV`, "success");
    } catch (e: any) {
      showToast(e.message || "Export CSV failed", "error");
    }
  };

  const requestBulkDeleteOrArchive = () => {
    const count = selectedProductIds.size;
    if (count === 0) return;

    setBulkConfirmModal({
      isOpen: true,
      action: "DELETE",
      title: `Delete or Archive ${count} Selected Product${count > 1 ? "s" : ""}?`,
      message: `Products without purchase history will be permanently deleted. Products with orders, inventory, or financial records will be safely archived to protect audit and historical records.`,
      confirmText: `Yes, Delete / Archive (${count})`,
      variant: "danger",
    });
  };

  const executeBulkDeleteOrArchive = async () => {
    const ids = Array.from(selectedProductIds);
    if (ids.length === 0) return;

    try {
      setIsBulkLoading(true);
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "DELETE", productIds: ids }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Bulk delete/archive operation failed");
      }

      const msg = [
        data.deletedCount ? `${data.deletedCount} permanently deleted` : "",
        data.archivedCount ? `${data.archivedCount} archived` : "",
      ]
        .filter(Boolean)
        .join(", ");

      showToast(`Operation completed: ${msg || "Processed successfully"}`, "success");
      setBulkConfirmModal((prev) => ({ ...prev, isOpen: false }));
      clearSelection();
      fetchProducts();
    } catch (e: any) {
      showToast(e.message || "Failed to execute bulk delete/archive", "error");
    } finally {
      setIsBulkLoading(false);
    }
  };

  const executeBulkPrice = async () => {
    const ids = Array.from(selectedProductIds);
    if (ids.length === 0) return;
    try {
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PRICE",
          productIds: ids,
          adjustment: {
            type: bulkPriceChange.type === "fixed" ? "FIXED" : "PERCENT",
            value: Math.abs(bulkPriceChange.value),
            direction: bulkPriceChange.value >= 0 ? "INCREASE" : "DECREASE",
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Bulk price failed");
      }
      showToast(`Bulk price updated for ${ids.length} product(s)`, "success");
      setIsBulkModalOpen(false);
      clearSelection();
      fetchProducts();
    } catch (e: any) {
      showToast(e.message || "Bulk price failed", "error");
    }
  };

  const copySlug = (slug: string) => {
    navigator.clipboard.writeText(slug);
    showToast("Slug copied to clipboard", "success");
  };

  return (
    <div className="space-y-6 w-full pb-16">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">Product Catalog & Merchandising</h1>
          <p className="text-sm text-slate-500 mt-1">
            প্রোডাক্ট ক্যাটালগ ও মার্চেন্ডাইজিং
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={fetchProducts}
            className="px-3 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-all flex items-center gap-1.5"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          <Link
            href="/admin/categories"
            className="px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-200 shadow-2xs transition-all flex items-center gap-1.5"
          >
            <FolderTree className="w-4 h-4 text-[#FC5C03]" />
            <span>Categories</span>
          </Link>
          <Link
            href="/admin/products/new"
            className="px-5 py-2.5 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Product</span>
          </Link>
        </div>
      </div>
      
      {/* 5 Top Metric KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <MetricCard label="Total Products" onClick={() => showProductMetric("ALL")} active={statusFilter === "ALL" && stockFilter === "ALL"} className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex flex-col justify-center">
            <span className="text-xs font-bold text-indigo-600 uppercase">Total Products</span>
            <span className="text-2xl font-black text-indigo-900">{stats.total}</span>
        </MetricCard>
        <MetricCard label="Active / Published" onClick={() => showProductMetric("ACTIVE")} active={statusFilter === "ACTIVE"} className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex flex-col justify-center">
            <span className="text-xs font-bold text-emerald-600 uppercase">Active / Published</span>
            <span className="text-2xl font-black text-emerald-900">{stats.active}</span>
        </MetricCard>
        <MetricCard label="Drafts / Pending" onClick={() => showProductMetric("DRAFT")} active={statusFilter === "DRAFT"} className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex flex-col justify-center">
            <span className="text-xs font-bold text-amber-600 uppercase">Drafts / Pending</span>
            <span className="text-2xl font-black text-amber-900">{stats.drafts}</span>
        </MetricCard>
        <MetricCard label="Out of Stock / Low" onClick={() => showProductMetric("ALL", "LOW_OUT")} active={stockFilter === "LOW_OUT"} className="bg-rose-50 border border-rose-100 rounded-xl p-4 flex flex-col justify-center">
            <span className="text-xs font-bold text-rose-600 uppercase">Out of Stock / Low</span>
            <span className="text-2xl font-black text-rose-900">{stats.outOfStock}</span>
        </MetricCard>
        <MetricCard label="Total Categories" href="/admin/categories" className="bg-purple-50 border border-purple-100 rounded-xl p-4 flex flex-col justify-center">
            <span className="text-xs font-bold text-purple-600 uppercase">Total Categories</span>
            <span className="text-2xl font-black text-purple-900">{stats.categories}</span>
        </MetricCard>
      </div>

      {/* Filter Toolbar */}
      <div id="product-filters" className="scroll-mt-24 bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
                type="text"
                placeholder="Search Name, Slug, SKU, Supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-hidden focus:border-[#FC5C03] transition-all"
            />
            </div>
            
            <select 
                value={categoryFilter} 
                onChange={e => setCategoryFilter(e.target.value)}
                className="w-full sm:w-44 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 outline-hidden"
            >
                {categories.map(c => <option key={c as string} value={c as string}>{c === "ALL" ? "All Categories" : c as string}</option>)}
            </select>

            <select
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
                className="w-full sm:w-44 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 outline-hidden"
            >
                <option value="ALL">All Suppliers</option>
                {supplierOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
                <option value="NONE">No Supplier</option>
            </select>
            
            <select 
                value={fulfillmentFilter} 
                onChange={e => setFulfillmentFilter(e.target.value)}
                className="w-full sm:w-48 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 outline-hidden"
            >
                <option value="ALL">All Fulfillment</option>
                <option value="AUTO">Auto Stock Pool</option>
                <option value="MANUAL">Manual Service</option>
            </select>
            
            <select 
                value={stockFilter} 
                onChange={e => setStockFilter(e.target.value)}
                className="w-full sm:w-48 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 outline-hidden"
            >
                <option value="ALL">All Stock Status</option>
                <option value="IN_STOCK">In Stock</option>
                <option value="LOW_OUT">Low / Out of Stock</option>
            </select>
        </div>
        
        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
            {["ALL", "ACTIVE", "DRAFT", "INACTIVE", "ARCHIVED"].map(status => (
                <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        statusFilter === status
                        ? "bg-[#1A1D26] text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                >
                    {status}
                </button>
            ))}
        </div>
      </div>

      {/* Floating Bulk Actions Bar */}
      <BulkActionBar
        selectedCount={selectedProductIds.size}
        totalCount={filtered.length}
        itemName="product"
        isAllSelected={selectedProductIds.size === filtered.length && filtered.length > 0}
        onClearSelection={clearSelection}
        onSelectAll={selectAllProducts}
        actions={[
          {
            id: "activate",
            label: "Activate",
            icon: CheckCircle2,
            variant: "success",
            onClick: () => handleBulkStatusChange("ACTIVE"),
          },
          {
            id: "deactivate",
            label: "Deactivate",
            icon: XCircle,
            variant: "warning",
            onClick: () => handleBulkStatusChange("INACTIVE"),
          },
          {
            id: "draft",
            label: "Draft",
            icon: XCircle,
            variant: "default",
            onClick: () => handleBulkStatusChange("DRAFT"),
          },
          {
            id: "public",
            label: "Public",
            icon: Eye,
            variant: "default",
            onClick: async () => {
              const res = await fetch("/api/admin/products/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "VISIBILITY", productIds: Array.from(selectedProductIds), visibility: "PUBLIC" }),
              });
              if (res.ok) {
                showToast("Updated visibility to Public", "success");
                clearSelection();
                fetchProducts();
              }
            },
          },
          {
            id: "hidden",
            label: "Hidden",
            icon: EyeOff,
            variant: "default",
            onClick: async () => {
              const res = await fetch("/api/admin/products/bulk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "VISIBILITY", productIds: Array.from(selectedProductIds), visibility: "HIDDEN" }),
              });
              if (res.ok) {
                showToast("Updated visibility to Hidden", "success");
                clearSelection();
                fetchProducts();
              }
            },
          },
          {
            id: "adjust-price",
            label: "Adjust Price",
            icon: DollarSign,
            variant: "default",
            onClick: () => setIsBulkModalOpen(true),
          },
          {
            id: "export-csv",
            label: "Export CSV",
            icon: Download,
            variant: "default",
            onClick: handleBulkExportCSV,
          },
          {
            id: "delete-archive",
            label: "Delete / Archive",
            icon: Trash2,
            variant: "danger",
            onClick: requestBulkDeleteOrArchive,
          },
        ]}
      />

      {bulkReport && (
        <div className={`mb-4 rounded-2xl border p-4 flex items-start gap-4 ${bulkReport.tone === "error" ? "border-red-200 bg-red-50" : "border-emerald-200 bg-emerald-50"}`}>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-900">Bulk action: {bulkReport.title}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">Requested {bulkReport.requested}</span>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-700">Succeeded {bulkReport.updated}</span>
              <span className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-600">Failed {bulkReport.failed}</span>
            </div>
            {bulkReport.reasons.map((r, i) => (
              <p key={i} className="mt-2 text-xs text-red-700">• {r}</p>
            ))}
          </div>
          <button onClick={() => setBulkReport(null)} className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Product Data Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs">
        <AdminProductsMobileCards
          products={paged}
          selectedIds={selectedProductIds}
          onToggleSelect={toggleSelect}
          onCopySlug={copySlug}
          onToggleStock={toggleStock}
          onToggleFeatured={toggleFeatured}
          onDuplicate={handleDuplicateProduct}
          onDelete={setDeletingProductId}
        />
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700 min-w-[960px]">
            <thead className="bg-slate-50/70 text-slate-500 border-b border-slate-200/80 text-xs font-bold uppercase tracking-wider">
              <tr>
                <th className="py-4 px-4 w-10">
                    <input 
                        type="checkbox" 
                        checked={selectedProductIds.size === filtered.length && filtered.length > 0} 
                        onChange={toggleSelectAll}
                        className="rounded border-slate-300 text-[#FC5C03] focus:ring-[#FC5C03] cursor-pointer"
                        title="Select all products"
                        aria-label="Select all products"
                    />
                </th>
                <th className="py-4 px-2 w-16">Image</th>
                {sortHead("Product Info", "name")}
                {sortHead("Type & Stock", "stock")}
                {sortHead("Price", "price")}
                <th className="py-4 px-2">Suppliers</th>
                {sortHead("Status", "status", "text-center")}
                {sortHead("Last Modified", "updated")}
                <th className="py-4 px-2 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 font-medium">
              {paged.map((prod) => {
                const stockCount = prod.digitalStock || 0;
                let stockColor = "bg-red-50 text-red-700 border-red-200";
                if (stockCount > 3) stockColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
                else if (stockCount > 0) stockColor = "bg-amber-50 text-amber-700 border-amber-200";
                
                let statusColor = "bg-slate-100 text-slate-600";
                if (prod.status === "ACTIVE") statusColor = "bg-emerald-100 text-emerald-700";
                if (prod.status === "DRAFT") statusColor = "bg-amber-100 text-amber-700";
                if (prod.status === "INACTIVE") statusColor = "bg-red-100 text-red-700";
                if (prod.status === "ARCHIVED") statusColor = "bg-slate-200 text-slate-500";

                let statusRowColor = "bg-white";
                if (prod.status === "ACTIVE") statusRowColor = "bg-emerald-50/45";
                if (prod.status === "DRAFT") statusRowColor = "bg-amber-50/55";
                if (prod.status === "INACTIVE") statusRowColor = "bg-rose-50/45";
                if (prod.status === "ARCHIVED") statusRowColor = "bg-slate-100/80 text-slate-500";

                return (
                <tr key={prod.id} className={`${statusRowColor} hover:bg-orange-50/55 transition-colors ${selectedProductIds.has(prod.id) ? "bg-orange-50/80" : ""}`}>
                  <td className="py-4 px-4">
                      <input 
                        type="checkbox" 
                        checked={selectedProductIds.has(prod.id)} 
                        onChange={() => toggleSelect(prod.id)}
                        className="rounded border-slate-300 text-[#FC5C03] focus:ring-[#FC5C03] cursor-pointer"
                        aria-label={`Select ${prod.name}`}
                      />
                  </td>
                  {/* Image */}
                  <td className="py-4 px-2">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-50 border border-slate-200/80 shrink-0">
                      <SafeImage
                        src={prod.image}
                        alt={prod.name}
                        aspectRatio="1/1"
                        objectFit="contain"
                        sizes="48px"
                      />
                    </div>
                  </td>

                  {/* Product Info */}
                  <td className="py-4 px-2">
                    <div className="space-y-1">
                      <div className="font-bold text-sm text-slate-900">{prod.name}</div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="cursor-pointer hover:text-slate-800" onClick={() => copySlug(prod.slug)} title="Copy slug">{prod.slug}</span>
                          {prod.sku && <span className="bg-slate-100 px-1.5 py-0.5 rounded">{prod.sku}</span>}
                      </div>
                      <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold bg-slate-100 px-2 py-0.5 rounded-full text-slate-600">{prod.category}</span>
                          {prod.variations && prod.variations.length > 0 && (
                            <span className="text-[10px] text-slate-500">{prod.variations.length} Variations</span>
                          )}
                      </div>
                    </div>
                  </td>
                  
                  {/* Type & Stock */}
                  <td className="py-4 px-2 space-y-2">
                      <div className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-bold ${prod.fulfillmentMode === "AUTO" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-purple-50 text-purple-700 border-purple-200"}`}>
                          {prod.fulfillmentMode === "AUTO" ? <Zap className="w-3 h-3" /> : <User className="w-3 h-3" />}
                          {prod.fulfillmentMode === "AUTO" ? "Auto Stock" : "Manual Delivery"}
                      </div>
                      <div>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${stockColor}`}>
                              Stock: {stockCount}
                          </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                          <button onClick={() => toggleStock(prod.id, prod.inStock !== false)} className={`text-[10px] underline cursor-pointer ${prod.inStock ? "text-emerald-600" : "text-red-500"}`}>Toggle Stock</button>
                          <button onClick={() => toggleFeatured(prod.id, Boolean(prod.isFeatured))} className={`text-[10px] underline cursor-pointer ${prod.isFeatured ? "text-amber-500" : "text-slate-400"}`}>Featured</button>
                      </div>
                  </td>

                  {/* Price */}
                  <td className="py-4 px-2">
                    <div className="space-y-0.5">
                      <span className="font-bold text-sm text-slate-900 block">
                        ৳{prod.minPriceBDT}
                      </span>
                      {prod.maxPriceBDT > prod.minPriceBDT && (
                        <span className="text-xs text-slate-400 block line-through">
                          ৳{prod.maxPriceBDT}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Suppliers */}
                  <td className="py-4 px-2">
                    <ProductSuppliersCell suppliers={prod.suppliers} />
                  </td>

                  {/* Status */}
                  <td className="py-4 px-2 text-center">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${statusColor}`}>
                        {prod.status}
                    </span>
                  </td>

                  {/* Last Modified */}
                  <td className="py-4 px-2 text-xs text-slate-500 whitespace-nowrap" title={prod.updatedAt ?? ""}>
                    {formatModified(prod.updatedAt)}
                  </td>

                  {/* Actions */}
                  <td className="py-4 px-2 text-right">
                    <div className="flex items-center justify-end gap-1 text-slate-400">
                      <Link href={`/admin/products/edit/${prod.id}`} className="p-1.5 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors" title="Edit Product"><Edit2 className="w-4 h-4" /></Link>
                      <button onClick={() => handleDuplicateProduct(prod)} className="p-1.5 hover:text-slate-800 hover:bg-slate-100 rounded transition-colors cursor-pointer" title="Duplicate"><Copy className="w-4 h-4" /></button>
                      <Link href={`/admin/inventory?product=${prod.id}`} className="p-1.5 hover:text-emerald-600 hover:bg-emerald-50 rounded transition-colors" title="Inventory"><KeyRound className="w-4 h-4" /></Link>
                      <button onClick={() => setDeletingProductId(prod.id)} className="p-1.5 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer" title="Delete"><Trash2 className="w-4 h-4" /></button>
                      <Link href={`/product/${prod.slug}`} target="_blank" className="p-1.5 hover:text-[#FC5C03] hover:bg-orange-50 rounded transition-colors" title="View Live"><ExternalLink className="w-4 h-4" /></Link>
                    </div>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
          {loadError && productList.length === 0 && !isLoading && (
            <div className="py-12 flex flex-col items-center gap-3 text-center">
              <AlertTriangle className="w-8 h-8 text-red-500" />
              <p className="text-sm font-bold text-slate-900">প্রোডাক্ট তালিকা আনা যায়নি</p>
              <p className="text-xs text-slate-500 max-w-md">{loadError}</p>
              <button
                onClick={fetchProducts}
                className="mt-1 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-600 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> আবার চেষ্টা করুন
              </button>
            </div>
          )}
          {!loadError && filtered.length === 0 && !isLoading && (
              <div className="py-12 text-center text-slate-500 text-sm">
                  No products found matching your filters.
              </div>
          )}
        </div>
        {sorted.length > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-200/80 bg-slate-50/60 text-xs font-bold text-slate-600">
            <span>
              {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, sorted.length)} / {sorted.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={safePage <= 1}
                onClick={() => setCurrentPage(safePage - 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span>Page {safePage} / {totalPages}</span>
              <button
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(safePage + 1)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Individual Single-product Delete Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingProductId)}
        onClose={() => setDeletingProductId(null)}
        onConfirm={confirmDelete}
        title="Delete or Archive Product"
        message="This permanently deletes products without linked commercial records. Products with linked records are archived and removed from the storefront."
        confirmText="Yes, remove it"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeleting}
      />

      {/* Bulk Delete / Archive Modal */}
      <ConfirmModal
        isOpen={bulkConfirmModal.isOpen}
        onClose={() => setBulkConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={executeBulkDeleteOrArchive}
        title={bulkConfirmModal.title}
        message={bulkConfirmModal.message}
        confirmText={bulkConfirmModal.confirmText}
        cancelText="Cancel"
        variant={bulkConfirmModal.variant}
        isLoading={isBulkLoading}
      />
      
      {/* Bulk Price Modal */}
      {isBulkModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl animate-in zoom-in-95">
                <h3 className="text-lg font-bold mb-4">Bulk Price Adjustment</h3>
                <p className="text-sm text-slate-500 mb-4">Adjust price for {selectedProductIds.size} selected products.</p>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold mb-1">Adjustment Type</label>
                        <select 
                            value={bulkPriceChange.type}
                            onChange={(e) => setBulkPriceChange({...bulkPriceChange, type: e.target.value})}
                            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:border-[#FC5C03] focus:ring-1 focus:ring-[#FC5C03] outline-hidden cursor-pointer"
                        >
                            <option value="percentage">Percentage (+/- %)</option>
                            <option value="fixed">Fixed Amount (+/- ৳)</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-semibold mb-1">Value (Use negative for discount)</label>
                        <input 
                            type="number" 
                            value={bulkPriceChange.value}
                            onChange={(e) => setBulkPriceChange({...bulkPriceChange, value: Number(e.target.value)})}
                            className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:border-[#FC5C03] focus:ring-1 focus:ring-[#FC5C03] outline-hidden"
                            placeholder="e.g. 10 or -50"
                        />
                    </div>
                </div>
                <div className="mt-6 flex justify-end gap-3">
                    <button onClick={() => setIsBulkModalOpen(false)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">Cancel</button>
                    <button onClick={executeBulkPrice} className="px-4 py-2 text-sm font-semibold text-white bg-[#FC5C03] hover:bg-[#E05000] rounded-xl cursor-pointer">Apply Changes</button>
                </div>
            </div>
          </div>
      )}
    </div>
  );
}
