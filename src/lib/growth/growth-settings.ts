import { prisma } from "@/lib/prisma";
import { GROWTH_DEFAULTS, applyGrowthPatch, cleanCouponCode, cleanWebhookUrl, clampInt, type GrowthSettings } from "./growth-settings-core";

const KEY = "growth_settings";
const CACHE_MS = 60 * 1000;
let cache: { value: GrowthSettings; at: number } | null = null;

/** Env values are the fallback whenever the stored setting is absent. */
function fromEnv(): GrowthSettings {
  const url = cleanWebhookUrl(process.env.GROWTH_WEBHOOK_URL ?? null).value;
  return {
    ...GROWTH_DEFAULTS,
    abandonedDelayMins: clampInt(process.env.ABANDONED_CHECKOUT_DELAY_MINS, 5, 1440, GROWTH_DEFAULTS.abandonedDelayMins),
    renewalLeadDays: clampInt(process.env.RENEWAL_REMINDER_LEAD_DAYS, 1, 30, GROWTH_DEFAULTS.renewalLeadDays),
    renewalCouponCode: cleanCouponCode(process.env.RENEWAL_COUPON_CODE ?? null),
    growthWebhookUrl: url,
    growthWebhookSecret: process.env.GROWTH_WEBHOOK_SECRET?.trim() || null,
  };
}

/** Cached for 60 seconds. Falls back to env and defaults if the row is missing or unreadable. */
export async function getGrowthSettings(): Promise<GrowthSettings> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  let value = fromEnv();
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: KEY } });
    if (row?.value) {
      const stored = JSON.parse(row.value) as Record<string, unknown>;
      value = applyGrowthPatch(value, stored).settings;
    }
  } catch {
    // Keep env/default values; settings must never break a job.
  }
  cache = { value, at: Date.now() };
  return value;
}

export function invalidateGrowthSettings(): void {
  cache = null;
}

/** Saves a validated partial update. Returns validation errors without writing anything. */
export async function saveGrowthSettings(patch: Record<string, unknown>): Promise<{ ok: boolean; errors: string[]; settings?: GrowthSettings }> {
  const current = await getGrowthSettings();
  const { settings, errors } = applyGrowthPatch(current, patch);
  if (errors.length > 0) return { ok: false, errors };
  await prisma.siteSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: JSON.stringify(settings) },
    update: { value: JSON.stringify(settings) },
  });
  invalidateGrowthSettings();
  return { ok: true, errors: [], settings };
}
