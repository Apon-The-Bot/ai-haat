import { prisma } from "@/lib/prisma";

export interface StoredProductAeoMeta {
  faqs?: Array<{ question: string; answer: string }>;
  imageAlt?: string;
}

export const AEO_LEGACY_KEY = "product_aeo_meta_v1";
export const AEO_SHARD_PREFIX = "product_aeo:";

function safeParseJson<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function readProductAeoBySlug(slug: string): Promise<StoredProductAeoMeta> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return {};
  try {
    const [shard, legacy] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: `${AEO_SHARD_PREFIX}${cleanSlug}` } }),
      prisma.siteSetting.findUnique({ where: { key: AEO_LEGACY_KEY } }),
    ]);
    const fromShard = safeParseJson<StoredProductAeoMeta>(shard?.value);
    if (fromShard) return fromShard;
    const legacyMap = safeParseJson<Record<string, StoredProductAeoMeta>>(legacy?.value);
    return legacyMap?.[cleanSlug] || {};
  } catch {
    return {};
  }
}

export async function writeProductAeoBySlug(slug: string, meta: StoredProductAeoMeta): Promise<void> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return;
  const key = `${AEO_SHARD_PREFIX}${cleanSlug}`;
  const value = JSON.stringify(meta || {});
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function readAllProductAeoMap(): Promise<Record<string, StoredProductAeoMeta>> {
  try {
    const rows = await prisma.siteSetting.findMany({
      where: {
        OR: [{ key: AEO_LEGACY_KEY }, { key: { startsWith: AEO_SHARD_PREFIX } }],
      },
    });
    const result: Record<string, StoredProductAeoMeta> = {};
    const legacyRow = rows.find((r) => r.key === AEO_LEGACY_KEY);
    const legacyMap = safeParseJson<Record<string, StoredProductAeoMeta>>(legacyRow?.value);
    if (legacyMap && typeof legacyMap === "object") {
      Object.assign(result, legacyMap);
    }
    for (const row of rows) {
      if (!row.key.startsWith(AEO_SHARD_PREFIX)) continue;
      const slug = row.key.slice(AEO_SHARD_PREFIX.length);
      const parsed = safeParseJson<StoredProductAeoMeta>(row.value);
      if (slug && parsed) {
        result[slug] = parsed;
      }
    }
    return result;
  } catch {
    return {};
  }
}
