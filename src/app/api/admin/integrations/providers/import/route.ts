import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { invalidateMetaCatalogCache } from "@/lib/seo/meta-feed";
import { requireAdminMfa } from "@/lib/auth-guard";
import {
  calculateSellingPrice,
  getEffectivePricingRule,
  getProviderPricingSettings,
  getProviderProductLinks,
  makeProviderLinkKey,
  saveProviderProductLinks,
} from "@/lib/provider-pricing";

export const dynamic = "force-dynamic";

interface ImportItemPayload {
  providerId: string;
  providerProductId: string;
  name: string;
  description?: string | null;
  costUsd: number | null;
  costBdtFallback?: number | null;
  availability?: string;
  deliveryMode: "auto" | "manual";
  pricingMode: "auto" | "manual";
  manualPriceBdt?: number | null;
}

function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "product"}-${randomUUID().slice(0, 6)}`;
}

export async function POST(req: Request) {
  const auth = await requireAdminMfa();
  if (!("user" in auth)) {
    return NextResponse.json(
      { ok: false, message: "Admin MFA verification required." },
      { status: 403 }
    );
  }

  try {
    const body = (await req.json()) as { items?: ImportItemPayload[] };
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      return NextResponse.json({ ok: false, message: "No items provided for import." }, { status: 400 });
    }

    const settings = await getProviderPricingSettings();
    const links = await getProviderProductLinks();
    const imported: Array<{ providerProductId: string; productId: string; slug: string }> = [];
    const skipped: string[] = [];

    for (const item of items) {
      const linkKey = makeProviderLinkKey(item.providerId, item.providerProductId);
      if (links[linkKey]) {
        skipped.push(item.providerProductId);
        continue;
      }

      const rule = getEffectivePricingRule(settings, item.providerId);
      const calc = calculateSellingPrice({
        costUsd: item.costUsd,
        costBdtFallback: item.costBdtFallback,
        rule,
        pricingMode: item.pricingMode,
        manualPriceBdt: item.manualPriceBdt,
      });

      const sellingPrice = calc.sellingPriceBdt ?? 99;
      const inStock = (item.availability || "").toLowerCase() !== "out_of_stock";
      const slug = slugify(item.name);
      const desc = (item.description || item.name).slice(0, 2000);

      const created = await prisma.product.create({
        data: {
          slug,
          name: item.name.slice(0, 200),
          category: "Digital Products",
          categories: JSON.stringify(["Digital Products"]),
          image: "/images/placeholder-product.png",
          minPriceBDT: sellingPrice,
          maxPriceBDT: sellingPrice,
          regularPriceBDT: sellingPrice,
          costPriceBDT: calc.baseCostBdt,
          shortDesc: desc.slice(0, 240),
          descriptionBangla: desc,
          descriptionEnglish: desc,
          features: JSON.stringify([]),
          fulfillmentType: item.deliveryMode === "auto" ? "AUTO_STOCK" : "MANUAL",
          status: "DRAFT",
          inStock,
        },
        select: { id: true, slug: true },
      });

      links[linkKey] = {
        productId: created.id,
        slug: created.slug,
        providerId: item.providerId,
        providerProductId: item.providerProductId,
        deliveryMode: item.deliveryMode,
        pricingMode: item.pricingMode,
        manualPriceBdt: item.pricingMode === "manual" ? sellingPrice : null,
        costPriceUsd: item.costUsd,
        lastSyncedAt: new Date().toISOString(),
        marginWarning: calc.marginWarning,
      };

      imported.push({
        providerProductId: item.providerProductId,
        productId: created.id,
        slug: created.slug,
      });
    }

    await saveProviderProductLinks(links);
    invalidateMetaCatalogCache();

    return NextResponse.json({
      ok: true,
      importedCount: imported.length,
      skippedCount: skipped.length,
      imported,
      skipped,
      links,
    });
  } catch (err) {
    console.error("Provider import error:", err);
    return NextResponse.json({ ok: false, message: "Failed to import products." }, { status: 500 });
  }
}
