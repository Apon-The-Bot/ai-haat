import { prisma } from "@/lib/prisma";

export interface MetaCatalogProductOverride {
  excludeFromMetaFeed?: boolean;
  metaTitle?: string;
  metaDescription?: string;
}

export const META_CATALOG_OVERRIDES_KEY = "meta_catalog_overrides_v1";

export async function readAllMetaCatalogOverrides(): Promise<
  Record<string, MetaCatalogProductOverride>
> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: META_CATALOG_OVERRIDES_KEY },
    });
    if (!row?.value) return {};
    const parsed = JSON.parse(row.value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function resolveProductMetaOverride(
  all: Record<string, MetaCatalogProductOverride>,
  product: { id: string; slug: string }
): MetaCatalogProductOverride {
  return all[product.id] || all[product.slug] || {};
}

export async function saveMetaCatalogOverride(
  key: string,
  override: MetaCatalogProductOverride,
  aliasKeys: string[] = []
): Promise<MetaCatalogProductOverride> {
  const cleanKey = key.trim();
  const all = await readAllMetaCatalogOverrides();
  for (const alias of aliasKeys) {
    const cleanAlias = alias.trim();
    if (cleanAlias && cleanAlias !== cleanKey) {
      delete all[cleanAlias];
    }
  }
  const sanitized: MetaCatalogProductOverride = {
    excludeFromMetaFeed: Boolean(override.excludeFromMetaFeed),
    metaTitle: typeof override.metaTitle === "string" ? override.metaTitle.trim().slice(0, 150) : undefined,
    metaDescription:
      typeof override.metaDescription === "string"
        ? override.metaDescription.trim().slice(0, 5000)
        : undefined,
  };

  if (
    !sanitized.excludeFromMetaFeed &&
    !sanitized.metaTitle &&
    !sanitized.metaDescription
  ) {
    delete all[cleanKey];
  } else {
    all[cleanKey] = sanitized;
  }

  await prisma.siteSetting.upsert({
    where: { key: META_CATALOG_OVERRIDES_KEY },
    create: { key: META_CATALOG_OVERRIDES_KEY, value: JSON.stringify(all) },
    update: { value: JSON.stringify(all) },
  });

  return sanitized;
}
