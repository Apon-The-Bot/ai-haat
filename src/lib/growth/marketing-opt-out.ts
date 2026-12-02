import { prisma } from "@/lib/prisma";
import { verifyUnsubscribeToken } from "./abandoned-checkout-core";

/** Verifies a signed token and records the opt-out. Returns false for invalid tokens. */
export async function applyMarketingOptOut(token: unknown): Promise<boolean> {
  const verified = verifyUnsubscribeToken(token);
  if (!verified) return false;
  const { email, phone, source } = verified;
  const ids = [email ? { email } : null, phone ? { phone } : null].filter(Boolean) as Array<{ email?: string; phone?: string }>;

  for (const id of ids) {
    await prisma.marketingOptOut.upsert({
      where: id.email ? { email: id.email } : { phone: id.phone! },
      create: { ...id, source },
      update: {},
    });
  }
  await prisma.abandonedCheckout.updateMany({
    where: {
      status: { in: ["active", "reminded"] },
      OR: ids.map((id) => (id.email ? { customerEmail: id.email } : { customerPhone: id.phone })),
    },
    data: { status: "opted_out" },
  });
  return true;
}
