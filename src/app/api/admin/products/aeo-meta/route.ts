import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

export interface ProductAeoMeta {
  faqs?: Array<{ question: string; answer: string }>;
  imageAlt?: string;
}

const AEO_META_KEY = "product_aeo_meta_v1";

async function readAllAeoMeta(): Promise<Record<string, ProductAeoMeta>> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: AEO_META_KEY } });
    return row?.value ? (JSON.parse(row.value) as Record<string, ProductAeoMeta>) : {};
  } catch {
    return {};
  }
}

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const all = await readAllAeoMeta();
  return NextResponse.json({ ok: true, meta: slug ? all[slug] || {} : {} });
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
  const all = await readAllAeoMeta();
  all[body.slug.trim()] = body.meta || {};
  await prisma.siteSetting.upsert({
    where: { key: AEO_META_KEY },
    create: { key: AEO_META_KEY, value: JSON.stringify(all) },
    update: { value: JSON.stringify(all) },
  });
  return NextResponse.json({ ok: true });
}
