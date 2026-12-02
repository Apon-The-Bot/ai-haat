import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { checkEmailDns } from "@/lib/diagnostics/email-dns";
import { domainFromAddress, isValidSelector } from "@/lib/diagnostics/email-dns-core";
import { getDefaultFromAddress, isSmtpConfigured } from "@/lib/email-service";
import { buildDkimOptions } from "@/lib/email-hygiene-core";

export const dynamic = "force-dynamic";

const DEFAULT_SELECTOR = "default";

/** SPF, DKIM and DMARC for the sending domain. Admin only. */
export async function GET(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const selector = (req.nextUrl.searchParams.get("selector") || DEFAULT_SELECTOR).trim();
  if (!isValidSelector(selector)) {
    return NextResponse.json({ success: false, error: "Invalid DKIM selector" }, { status: 400 });
  }
  const refresh = req.nextUrl.searchParams.get("refresh") === "1";
  const domain = domainFromAddress(getDefaultFromAddress());
  const report = await checkEmailDns(domain, selector, refresh);

  return NextResponse.json(
    {
      success: true,
      domain,
      selector,
      smtpConfigured: isSmtpConfigured(),
      dkimSigningConfigured: buildDkimOptions(process.env) !== null,
      spf: report.spf,
      dkim: report.dkim,
      dmarc: report.dmarc,
      checkedAt: report.checkedAt,
      cached: report.cached,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
