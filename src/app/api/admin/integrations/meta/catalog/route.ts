import { NextResponse } from "next/server";
import { requireAdminMfa } from "@/lib/auth-guard";
import { isSameOriginMutation } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/seo";
import {
  buildMetaCatalogFeed,
  getMetaCatalogCacheStats,
  invalidateMetaCatalogCache,
} from "@/lib/seo/meta-feed";
import {
  readAllMetaCatalogOverrides,
  resolveProductMetaOverride,
  saveMetaCatalogOverride,
} from "@/lib/seo/meta-feed-overrides";

export const dynamic = "force-dynamic";

const FEED_URL = `${SITE_URL}/feed/meta.xml`;

function toStatsPayload(
  entry:
    | Awaited<ReturnType<typeof buildMetaCatalogFeed>>
    | NonNullable<ReturnType<typeof getMetaCatalogCacheStats>>
) {
  return {
    itemCount: entry.itemCount,
    productCount: entry.productCount,
    excludedCount: entry.excludedCount,
    draftCount: entry.draftCount,
    skippedInvalidCount: entry.skippedInvalidCount,
    lastGeneratedAt: entry.lastGeneratedAt,
    etag: entry.etag,
  };
}

export async function GET(req: Request) {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const id = (searchParams.get("id") || "").trim();
  const slug = (searchParams.get("slug") || "").trim();

  if (id || slug) {
    const all = await readAllMetaCatalogOverrides();
    const override = resolveProductMetaOverride(all, { id, slug });
    return NextResponse.json({
      ok: true,
      feedUrl: FEED_URL,
      override: {
        excludeFromMetaFeed: Boolean(override.excludeFromMetaFeed),
        metaTitle: override.metaTitle || "",
        metaDescription: override.metaDescription || "",
      },
    });
  }

  const cached = getMetaCatalogCacheStats();
  const entry = cached || (await buildMetaCatalogFeed());
  return NextResponse.json({
    ok: true,
    feedUrl: FEED_URL,
    stats: toStatsPayload(entry),
  });
}

export async function POST(req: Request) {
  if (!isSameOriginMutation(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin" }, { status: 403 });
  }

  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;

  const rl = checkRateLimit(`admin:meta-catalog:${auth.user.id}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please wait a moment." },
      { status: 429 }
    );
  }

  let body: {
    action?: string;
    productId?: string;
    slug?: string;
    excludeFromMetaFeed?: boolean;
    metaTitle?: string;
    metaDescription?: string;
  } = {};

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload" }, { status: 400 });
  }

  if (body.action === "rebuild") {
    invalidateMetaCatalogCache();
    const rebuilt = await buildMetaCatalogFeed({ forceRefresh: true });
    return NextResponse.json({
      ok: true,
      feedUrl: FEED_URL,
      stats: toStatsPayload(rebuilt),
    });
  }

  if (body.action === "save_override") {
    const productId = String(body.productId || "").trim();
    const slug = String(body.slug || "").trim();
    const key = productId || slug;
    if (!key || key.length > 128) {
      return NextResponse.json(
        { ok: false, error: "Product ID or slug is required." },
        { status: 400 }
      );
    }

    const aliasKeys = productId && slug && slug !== productId ? [slug] : [];
    const saved = await saveMetaCatalogOverride(
      key,
      {
        excludeFromMetaFeed: Boolean(body.excludeFromMetaFeed),
        metaTitle: typeof body.metaTitle === "string" ? body.metaTitle : undefined,
        metaDescription:
          typeof body.metaDescription === "string" ? body.metaDescription : undefined,
      },
      aliasKeys
    );
    invalidateMetaCatalogCache();

    return NextResponse.json({
      ok: true,
      override: {
        excludeFromMetaFeed: Boolean(saved.excludeFromMetaFeed),
        metaTitle: saved.metaTitle || "",
        metaDescription: saved.metaDescription || "",
      },
    });
  }

  return NextResponse.json({ ok: false, error: "Unsupported action" }, { status: 400 });
}
