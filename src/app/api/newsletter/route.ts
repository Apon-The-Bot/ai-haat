import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return NextResponse.json({ success: false, error: "Invalid email address" }, { status: 400 });
    }

    // Respect prior unsubscribes: never re-subscribe a suppressed address.
    const suppressed = await prisma.emailSuppression.findUnique({ where: { email } });
    if (suppressed) {
      return NextResponse.json({ success: false, error: "This address has opted out of emails." }, { status: 409 });
    }

    await prisma.emailContact.upsert({
      where: { email },
      create: {
        email,
        isSubscribed: true,
        promotionalConsent: true,
        newsletterConsent: true,
        productUpdateConsent: true,
        source: "NEWSLETTER",
      },
      update: {
        isSubscribed: true,
        newsletterConsent: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("[Newsletter POST Error]:", error);
    return NextResponse.json({ success: false, error: "Subscription failed" }, { status: 500 });
  }
}
