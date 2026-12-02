import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { getGrowthSettings, saveGrowthSettings } from "@/lib/growth/growth-settings";
import { toPublicGrowthSettings } from "@/lib/growth/growth-settings-core";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const settings = await getGrowthSettings();
  return NextResponse.json({ success: true, settings: toPublicGrowthSettings(settings) }, { headers: NO_STORE });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return NextResponse.json({ success: false, error: "Invalid payload" }, { status: 400 });
  }
  const result = await saveGrowthSettings(body);
  if (!result.ok) {
    return NextResponse.json({ success: false, errors: result.errors }, { status: 400, headers: NO_STORE });
  }
  return NextResponse.json(
    { success: true, settings: toPublicGrowthSettings(result.settings!) },
    { headers: NO_STORE }
  );
}
