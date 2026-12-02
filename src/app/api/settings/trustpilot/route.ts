import { NextResponse } from "next/server";
import { getTrustpilotSettings } from "@/lib/commerce/trustpilot";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getTrustpilotSettings();
  return NextResponse.json(
    { success: true, settings },
    { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
  );
}
