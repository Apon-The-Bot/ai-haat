// Pure GA4 ecommerce payload helpers. No window, DOM or prisma access, so they run in node --test.
// item_id uses the same rule as the Meta and Google feeds (product id, or product:variation).

export const GA4_CURRENCY = "BDT";
export const GA4_BRAND = "AI Haat";

export function catalogItemId(productId: string, variationId?: string | null): string {
  const p = String(productId || "").trim();
  const v = variationId ? String(variationId).trim() : "";
  return !v || v === "default" ? p : `${p}:${v}`;
}

export interface Ga4Item {
  item_id: string;
  item_name: string;
  item_brand: string;
  item_category?: string;
  item_variant?: string;
  price: number;
  quantity: number;
}

/** Builds one GA4 item. Carries only catalog fields. Never a customer or contact field. */
export function buildGa4Item(input: {
  productId: string;
  productName: string;
  category?: string | null;
  variationId?: string | null;
  variationName?: string | null;
  priceBdt: number;
  quantity?: number;
}): Ga4Item {
  const price = Math.round(Number(input.priceBdt) * 100) / 100;
  const item: Ga4Item = {
    item_id: catalogItemId(input.productId, input.variationId),
    item_name: String(input.productName || "Digital product").slice(0, 100),
    item_brand: GA4_BRAND,
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    quantity: Math.max(1, Math.floor(Number(input.quantity) || 1)),
  };
  if (input.category) item.item_category = String(input.category).slice(0, 100);
  if (input.variationId && input.variationId !== "default" && input.variationName) {
    item.item_variant = String(input.variationName).slice(0, 100);
  }
  return item;
}

export function buildGa4Event(name: string, params: Record<string, unknown>): { name: string; params: Record<string, unknown> } {
  return { name, params: { currency: GA4_CURRENCY, ...params } };
}

const PII_KEYS = /(email|phone|mobile|name_?first|name_?last|customer|address|ip|user_?id|recipient)/i;

/** True when any key in the payload looks like personal data. Used by tests and dev assertions. */
export function containsPii(value: unknown, depth = 0): boolean {
  if (depth > 6 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((v) => containsPii(v, depth + 1));
  return Object.entries(value as Record<string, unknown>).some(([k, v]) => {
    if (PII_KEYS.test(k) && k !== "item_id") return true;
    return containsPii(v, depth + 1);
  });
}

/**
 * Decides whether the browser may send the GA4 purchase event.
 * Browser sends only when server-side MP is off, and only once per transaction per browser session.
 */
export function shouldSendClientPurchase(input: {
  serverPurchaseEnabled: boolean;
  transactionId: string;
  alreadySent: boolean;
}): boolean {
  if (input.serverPurchaseEnabled) return false;
  if (!input.transactionId) return false;
  return !input.alreadySent;
}

export const purchaseStorageKey = (transactionId: string) => `aihaat_ga4_purchase_${transactionId}`;
