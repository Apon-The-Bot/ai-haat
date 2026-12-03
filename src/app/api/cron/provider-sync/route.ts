import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runProviderAutoSyncCron } from "@/lib/commerce/provider-auto-sync";

export const dynamic = "force-dynamic";

async function handleRequest(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized: Invalid or missing Bearer CRON_SECRET" },
      { status: 401 }
    );
  }

  try {
    const rawProviders = req.nextUrl.searchParams.get("providers");
    const overrideCodes = rawProviders
      ? rawProviders
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : undefined;

    const report = await runProviderAutoSyncCron(overrideCodes);
    return NextResponse.json({
      success: true,
      ...report,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[Provider Auto Sync Cron Error]:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Provider sync failed" },
      { status: 500 }
    );
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
