// Pure validation and masking for Unified Growth Settings. No prisma imports.

export interface GrowthSettings {
  abandonedEmailsEnabled: boolean;
  abandonedDelayMins: number;
  renewalEmailsEnabled: boolean;
  renewalLeadDays: number;
  renewalCouponCode: string | null;
  growthWebhookUrl: string | null;
  growthWebhookSecret: string | null;
}

export const GROWTH_DEFAULTS: GrowthSettings = {
  abandonedEmailsEnabled: true,
  abandonedDelayMins: 20,
  renewalEmailsEnabled: true,
  renewalLeadDays: 3,
  renewalCouponCode: null,
  growthWebhookUrl: null,
  growthWebhookSecret: null,
};

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(n)));
}

export function parseBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "1") return true;
  if (value === "false" || value === "0") return false;
  return fallback;
}

/** Only https URLs are accepted for outbound webhooks. Empty means none. */
export function cleanWebhookUrl(raw: unknown): { value: string | null; error?: string } {
  if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) return { value: null };
  if (typeof raw !== "string") return { value: null, error: "Webhook URL must be text" };
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return { value: null, error: "Webhook URL must use https" };
    return { value: u.toString() };
  } catch {
    return { value: null, error: "Webhook URL is not a valid URL" };
  }
}

export function cleanCouponCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  return code ? code.slice(0, 40) : null;
}

/** Masks a secret for any response. Shows only the last four characters. */
export function maskSecret(secret: string | null | undefined): string | null {
  if (!secret) return null;
  return secret.length <= 4 ? "••••" : `••••••${secret.slice(-4)}`;
}

/**
 * Secret update rules: blank or missing keeps the existing secret. An explicit clear flag removes it.
 * A non-blank value replaces it.
 */
export function mergeWebhookSecret(
  incoming: unknown,
  clear: boolean,
  existing: string | null
): string | null {
  if (clear === true) return null;
  if (typeof incoming === "string" && incoming.trim() !== "") return incoming.trim().slice(0, 200);
  return existing;
}

/** Applies a partial update to current settings, validating and clamping every field. */
export function applyGrowthPatch(
  current: GrowthSettings,
  patch: Record<string, unknown>
): { settings: GrowthSettings; errors: string[] } {
  const errors: string[] = [];
  const url = cleanWebhookUrl(patch.growthWebhookUrl === undefined ? current.growthWebhookUrl : patch.growthWebhookUrl);
  if (url.error) errors.push(url.error);
  const settings: GrowthSettings = {
    abandonedEmailsEnabled: parseBool(patch.abandonedEmailsEnabled, current.abandonedEmailsEnabled),
    abandonedDelayMins: clampInt(patch.abandonedDelayMins, 5, 1440, current.abandonedDelayMins),
    renewalEmailsEnabled: parseBool(patch.renewalEmailsEnabled, current.renewalEmailsEnabled),
    renewalLeadDays: clampInt(patch.renewalLeadDays, 1, 30, current.renewalLeadDays),
    renewalCouponCode: patch.renewalCouponCode === undefined ? current.renewalCouponCode : cleanCouponCode(patch.renewalCouponCode),
    growthWebhookUrl: url.value,
    growthWebhookSecret: mergeWebhookSecret(patch.growthWebhookSecret, patch.clearWebhookSecret === true, current.growthWebhookSecret),
  };
  return { settings, errors };
}

/** Response shape for GET/PUT: the secret is never returned, only its mask. */
export function toPublicGrowthSettings(s: GrowthSettings) {
  const { growthWebhookSecret, ...rest } = s;
  return { ...rest, growthWebhookSecretMasked: maskSecret(growthWebhookSecret), hasWebhookSecret: !!growthWebhookSecret };
}
