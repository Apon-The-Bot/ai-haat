import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { readProductAeoBySlug, writeProductAeoBySlug, type StoredProductAeoMeta } from "@/lib/seo/aeo-store";

export type ProductAeoMeta = StoredProductAeoMeta;

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const meta = slug ? await readProductAeoBySlug(slug) : {};
  return NextResponse.json({ ok: true, meta });
}

export async function PUT(req: Request) {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const body = (await req.json()) as { slug?: string; meta?: ProductAeoMeta };
  if (!body.slug?.trim()) {
    return NextResponse.json({ ok: false, message: "Slug is required." }, { status: 400 });
  }
  await writeProductAeoBySlug(body.slug, body.meta || {});
  return NextResponse.json({ ok: true });
}
