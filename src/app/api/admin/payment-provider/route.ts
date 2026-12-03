import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAdminMfa, requireRecentMfa } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { logAdminAudit } from "@/lib/audit-logger";
import {
  PAYMENT_PROVIDER_KEY,
  PAYMENT_PROVIDERS,
  getActivePaymentProvider,
  isSelectableProvider,
} from "@/lib/payments/provider-registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminMfa();
  if (auth instanceof NextResponse) return auth;
  const active = await getActivePaymentProvider();
  return NextResponse.json({
    success: true,
    active,
    providers: PAYMENT_PROVIDERS,
    epsEnvEnabled: process.env.EPS_PAYMENT_ENABLED === "true",
  });
}

export async function POST(req: NextRequest) {
  const adminAuth = await requireAdmin();
  if (adminAuth instanceof NextResponse) return adminAuth;
  const mfaAuth = await requireRecentMfa(10);
  if (mfaAuth instanceof NextResponse) return mfaAuth;

  const body = await req.json().catch(() => null);
  const provider = body?.provider;
  if (!isSelectableProvider(provider)) {
    return NextResponse.json({ success: false, message: "Unknown or unavailable provider." }, { status: 400 });
  }

  const previous = await getActivePaymentProvider();
  await prisma.siteSetting.upsert({
    where: { key: PAYMENT_PROVIDER_KEY },
    create: { key: PAYMENT_PROVIDER_KEY, value: provider },
    update: { value: provider },
  });
  await logAdminAudit({
    actorId: adminAuth.user.id,
    actorEmail: adminAuth.user.email,
    action: "PAYMENT_PROVIDER_SWITCH",
    targetType: "PAYMENT_PROVIDER",
    targetId: provider,
    details: { from: previous, to: provider },
  });
  return NextResponse.json({ success: true, active: provider });
}
