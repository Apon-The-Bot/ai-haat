import { NextResponse } from "next/server";
import { getActivePaymentProvider } from "@/lib/payments/provider-registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const active = await getActivePaymentProvider();
  return NextResponse.json(
    { epsBillingRequired: active === "EPS" && process.env.EPS_PAYMENT_ENABLED === "true" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
