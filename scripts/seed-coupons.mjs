// Idempotent coupon seed. Usage: node scripts/seed-coupons.mjs [--apply]
// Dry-run by default; pass --apply to write. Run only against a DB you intend to change.
import { PrismaClient } from "@prisma/client";

const apply = process.argv.includes("--apply");
const COUPONS = [
  { code: "AIHAAT10", discountType: "PERCENTAGE", discountValue: 10, appliesTo: "ALL", minOrderBDT: 200, maxDiscountBDT: 200, usageLimit: 500, validUntil: new Date("2026-12-31T23:59:59Z") },
  { code: "SAVE5", discountType: "PERCENTAGE", discountValue: 5, appliesTo: "ALL", minOrderBDT: 100, maxDiscountBDT: 500, usageLimit: 5000, validUntil: new Date("2026-12-31T23:59:59Z") },
  { code: "RENEW10", discountType: "PERCENTAGE", discountValue: 10, appliesTo: "ALL", minOrderBDT: 100, maxDiscountBDT: 300, usageLimit: 2000, validUntil: new Date("2027-03-31T23:59:59Z") },
  { code: "FLAT50", discountType: "FLAT_BDT", discountValue: 50, appliesTo: "ALL", minOrderBDT: 250, usageLimit: 1000, validUntil: new Date("2027-03-31T23:59:59Z") },
];

const prisma = new PrismaClient();
try {
  for (const c of COUPONS) {
    console.log(`${apply ? "UPSERT" : "DRY-RUN"} ${c.code} (${c.discountType} ${c.discountValue})`);
    if (apply) {
      await prisma.coupon.upsert({
        where: { code: c.code },
        create: { ...c, isActive: true },
        update: { ...c, isActive: true },
      });
    }
  }
} finally {
  await prisma.$disconnect();
}
