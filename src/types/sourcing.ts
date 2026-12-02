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
}

export interface OrderItemSourcingInfo {
  mode: "AUTO_POOL" | "AUTO_BOT" | "MANUAL_BOT";
  fulfillmentType: string;
  localPoolAvailable: number;
  assignedStockBatch?: string | null;
  assignedSupplierName?: string | null;
  primary: SupplierSourceOption | null;
  backups: SupplierSourceOption[];
}
