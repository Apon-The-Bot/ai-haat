import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { isSmtpConfigured, sendEmail } from "@/lib/email-service";
import { normalizeEmail } from "@/lib/growth/abandoned-checkout-core";

export const dynamic = "force-dynamic";

/** Sends one test email through the real SMTP path so delivery can be verified end to end. */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (auth instanceof NextResponse) return auth;

  const body = (await req.json().catch(() => null)) as { to?: unknown } | null;
  const to = normalizeEmail(body?.to);
  if (!to) {
    return NextResponse.json({ ok: false, error: "A valid recipient email is required" }, { status: 400 });
  }
  if (!isSmtpConfigured()) {
    return NextResponse.json({ ok: false, error: "SMTP is not configured" }, { status: 503 });
  }

  const stamp = new Date().toISOString();
  const result = await sendEmail({
    to,
    subject: "AI Haat — email deliverability test",
    html: `<!doctype html><html><body style="font-family:system-ui,sans-serif"><h2>Test email</h2><p>If you can read this, SMTP delivery works.</p><p>Sent at ${stamp}.</p></body></html>`,
  });
  if (!result.success) {
    return NextResponse.json({ ok: false, error: "Send failed. Check SMTP settings." }, { status: 502 });
  }
  return NextResponse.json({ ok: true, messageId: result.messageId ?? null, simulated: !!result.simulated }, { headers: { "Cache-Control": "no-store" } });
}
