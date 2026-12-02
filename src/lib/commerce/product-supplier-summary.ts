import {
  resolveSupplierMappingStock,
  type ProviderAvailabilityMap,
} from "@/lib/commerce/provider-stock";
import type { ProductSupplierSummary } from "@/types";

interface AdminSupplierRef {
  id?: string;
  code: string;
  name?: string;
  telegram?: string | null;
}

interface AdminProductSupplierRow {
  variationId: string | null;
  supplierSku?: string | null;
  notes?: string | null;
  updatedAt?: Date | string | null;
  isPreferred?: boolean;
  supplier?: AdminSupplierRef | null;
}

interface AdminDigitalStockRow {
  variationId: string | null;
  supplier?: AdminSupplierRef | null;
}

/** Builds a deduplicated, sorted supplier list for admin product table display. */
export function summarizeAdminProductSuppliers(
  productSuppliers: AdminProductSupplierRow[] | undefined,
  digitalStocks: AdminDigitalStockRow[] | undefined,
  providerAvailability: ProviderAvailabilityMap
): ProductSupplierSummary[] {
  const byKey = new Map<string, ProductSupplierSummary>();

  for (const mapping of productSuppliers ?? []) {
    const sup = mapping.supplier;
    if (!sup) continue;
    const key = sup.id || sup.code;
    const stock = resolveSupplierMappingStock(
      {
        variationId: mapping.variationId,
        supplierSku: mapping.supplierSku,
        notes: mapping.notes,
        updatedAt: mapping.updatedAt,
        supplier: { code: sup.code },
      },
      providerAvailability
    );

    const existing = byKey.get(key);
    if (existing) {
      existing.isPreferred = Boolean(existing.isPreferred || mapping.isPreferred);
      existing.inStock = Boolean(existing.inStock || stock.inStock);
    } else {
      byKey.set(key, {
        id: sup.id || sup.code,
        name: sup.name || sup.code,
        code: sup.code,
        telegram: sup.telegram ?? null,
        isPreferred: Boolean(mapping.isPreferred),
        inStock: stock.inStock,
      });
    }
  }

  for (const row of digitalStocks ?? []) {
    const sup = row.supplier;
    if (!sup) continue;
    const key = sup.id || sup.code;
    const existing = byKey.get(key);
    if (existing) {
      existing.inStock = true;
    } else {
      byKey.set(key, {
        id: sup.id || sup.code,
        name: sup.name || sup.code,
        code: sup.code,
        telegram: sup.telegram ?? null,
        isPreferred: false,
        inStock: true,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    if (Boolean(b.isPreferred) !== Boolean(a.isPreferred)) return b.isPreferred ? 1 : -1;
    if (Boolean(b.inStock) !== Boolean(a.inStock)) return b.inStock ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}
