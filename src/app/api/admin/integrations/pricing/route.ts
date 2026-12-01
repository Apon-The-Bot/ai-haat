import { NextResponse } from "next/server";
import { requireAdmin, requireAdminMfa } from "@/lib/auth-guard";
import {
  getProviderPricingSettings,
  saveProviderPricingSettings,
  type ProviderPricingSettings,
} from "@/lib/provider-pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  const settings = await getProviderPricingSettings();
  return NextResponse.json({ ok: true, settings });
}

export async function PUT(req: Request) {
  const auth = await requireAdminMfa();
  if (!("user" in auth)) {
    return NextResponse.json(
      { ok: false, message: "Admin MFA verification required." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as ProviderPricingSettings;
    const saved = await saveProviderPricingSettings(body);
    return NextResponse.json({ ok: true, settings: saved });
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid pricing settings payload." }, { status: 400 });
  }
}
