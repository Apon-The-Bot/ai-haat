export interface SupplierSourceOption {
  supplierCode: string;
  supplierName: string;
  telegram: string | null;
  supplierSku: string;
  costUsd: number | null;
  costBdt: number;
  inStock: boolean;
  stockCount: number;
  deliveryMode: "auto" | "manual";
  isPreferred: boolean;
  variationName?: string | null;
}

export interface LocalPoolSourceInfo {
  supplierName: string;
  supplierCode?: string | null;
  telegram?: string | null;
  batchRef?: string | null;
  unitCostBDT?: number | null;
  availableCount: number;
  notes?: string | null;
}

export interface CatalogBotSuggestion {
  providerCode: string;
  supplierName: string;
  telegram: string | null;
  sku: string;
  title: string;
  costUsd: number | null;
  costBdt: number;
  inStock: boolean;
  stockCount: number;
}

export interface OrderItemSourcingInfo {
  mode: "AUTO_POOL" | "AUTO_BOT" | "MANUAL_BOT";
  fulfillmentType: string;
  canonicalProductId?: string | null;
  localPoolAvailable: number;
  localPoolSources?: LocalPoolSourceInfo[];
  assignedStockBatch?: string | null;
  assignedSupplierName?: string | null;
  assignedSupplierCode?: string | null;
  assignedSupplierTelegram?: string | null;
  primary: SupplierSourceOption | null;
  backups: SupplierSourceOption[];
  relatedSuppliers?: SupplierSourceOption[];
  suggestedBots?: CatalogBotSuggestion[];
}
