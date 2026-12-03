import { prisma } from "@/lib/prisma";

/**
 * Payment providers that can be made active from the admin panel.
 * Exactly one provider is active at a time (stored as a single SiteSetting value).
 */
export const PAYMENT_PROVIDERS = [
  { id: "PIPRAPAY", label: "PipraPay (default gateway)", selectable: true },
  { id: "EPS", label: "EPS", selectable: true },
  { id: "TOOLSBANDHU", label: "Toolsbandhu payment service", selectable: false },
] as const;

export type PaymentProviderId = (typeof PAYMENT_PROVIDERS)[number]["id"];

export const PAYMENT_PROVIDER_KEY = "PAYMENT_ACTIVE_PROVIDER";
const DEFAULT_PROVIDER: PaymentProviderId = "PIPRAPAY";

export function isSelectableProvider(value: unknown): value is PaymentProviderId {
  return PAYMENT_PROVIDERS.some((p) => p.id === value && p.selectable);
}

/** Returns the single active provider. Falls back to the default if the setting is missing or invalid. */
export async function getActivePaymentProvider(): Promise<PaymentProviderId> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: PAYMENT_PROVIDER_KEY } });
    if (row && isSelectableProvider(row.value)) return row.value;
  } catch (error) {
    console.warn("[Payment provider lookup failed, using default]:", error);
  }
  return DEFAULT_PROVIDER;
}
