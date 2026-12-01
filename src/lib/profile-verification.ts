import { prisma } from "@/lib/prisma";

export interface CustomerVerificationExtension {
  city?: string | null;
  country?: string | null;
  state?: string | null;
  zipCode?: string | null;
  gender?: "Male" | "Female" | "Other" | "" | null;
  dateOfBirth?: string | null;
}

export interface CustomerVerificationProfile extends CustomerVerificationExtension {
  fullName: string;
  email: string;
  phone: string;
  isProfileVerified: boolean;
  step1Complete: boolean;
  step2Complete: boolean;
  step3Complete: boolean;
}

const KEY_PREFIX = "user_profile_ext:";

export function normalizeBdPhoneDigits(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("01")) {
    return `88${digits}`;
  }
  if (digits.startsWith("880")) {
    return digits;
  }
  return digits;
}

export function computeVerificationSteps(fields: {
  fullName?: string | null;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  country?: string | null;
  state?: string | null;
  zipCode?: string | null;
  gender?: string | null;
  dateOfBirth?: string | null;
}) {
  const has = (v?: string | null) => Boolean(v && v.trim().length > 0);
  const step1Complete = has(fields.fullName) && has(fields.email);
  const step2Complete = has(fields.phone) && has(fields.city) && has(fields.country);
  const step3Complete =
    has(fields.state) &&
    has(fields.zipCode) &&
    has(fields.gender) &&
    has(fields.dateOfBirth);

  return {
    step1Complete,
    step2Complete,
    step3Complete,
    isProfileVerified: step1Complete && step2Complete && step3Complete,
  };
}

export async function getCustomerVerificationExtension(
  userId: string
): Promise<CustomerVerificationExtension> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: `${KEY_PREFIX}${userId}` },
    });
    if (!row?.value) return {};
    return JSON.parse(row.value) as CustomerVerificationExtension;
  } catch {
    return {};
  }
}

export async function saveCustomerVerificationExtension(
  userId: string,
  patch: Partial<CustomerVerificationExtension>
): Promise<CustomerVerificationExtension> {
  const current = await getCustomerVerificationExtension(userId);
  const clean = (val: string | null | undefined, max = 100) =>
    val === undefined ? undefined : val === null ? null : val.trim().slice(0, max) || null;

  const next: CustomerVerificationExtension = {
    city: patch.city !== undefined ? clean(patch.city, 80) : current.city,
    country: patch.country !== undefined ? clean(patch.country, 80) : current.country,
    state: patch.state !== undefined ? clean(patch.state, 80) : current.state,
    zipCode: patch.zipCode !== undefined ? clean(patch.zipCode, 20) : current.zipCode,
    gender:
      patch.gender !== undefined
        ? (["Male", "Female", "Other"].includes(String(patch.gender))
            ? (patch.gender as "Male" | "Female" | "Other")
            : null)
        : current.gender,
    dateOfBirth:
      patch.dateOfBirth !== undefined
        ? (/^\d{4}-\d{2}-\d{2}$/.test(String(patch.dateOfBirth || "").trim())
            ? String(patch.dateOfBirth).trim()
            : null)
        : current.dateOfBirth,
  };

  await prisma.siteSetting.upsert({
    where: { key: `${KEY_PREFIX}${userId}` },
    create: { key: `${KEY_PREFIX}${userId}`, value: JSON.stringify(next) },
    update: { value: JSON.stringify(next) },
  });

  return next;
}

export async function getVerifiedBadgeMap(
  users: Array<{ id: string; name?: string | null; email?: string | null; phone?: string | null }>
): Promise<Record<string, boolean>> {
  const uniqueIds = Array.from(new Set(users.map((u) => u.id).filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const rows = await prisma.siteSetting
    .findMany({
      where: { key: { in: uniqueIds.map((id) => `${KEY_PREFIX}${id}`) } },
    })
    .catch(() => []);

  const extById = new Map<string, CustomerVerificationExtension>();
  for (const r of rows) {
    const uid = r.key.slice(KEY_PREFIX.length);
    try {
      extById.set(uid, JSON.parse(r.value) as CustomerVerificationExtension);
    } catch {}
  }

  const out: Record<string, boolean> = {};
  for (const u of users) {
    const ext = extById.get(u.id) || {};
    out[u.id] = computeVerificationSteps({
      fullName: u.name,
      email: u.email,
      phone: u.phone,
      ...ext,
    }).isProfileVerified;
  }
  return out;
}

export async function syncCheckoutDetailsToProfile(params: {
  userId: string;
  phone?: string | null;
  city?: string | null;
  country?: string | null;
  state?: string | null;
  zipCode?: string | null;
}) {
  try {
    const cleanPhone = params.phone?.trim();
    if (cleanPhone && cleanPhone.length <= 30) {
      await prisma.user.updateMany({
        where: { id: params.userId, OR: [{ phone: null }, { phone: "" }] },
        data: { phone: cleanPhone },
      });
    }
    const currentExt = await getCustomerVerificationExtension(params.userId);
    const patch: Partial<CustomerVerificationExtension> = {};
    if (!currentExt.city && params.city?.trim()) patch.city = params.city.trim();
    if (!currentExt.country && params.country?.trim()) patch.country = params.country.trim();
    if (!currentExt.state && params.state?.trim()) patch.state = params.state.trim();
    if (!currentExt.zipCode && params.zipCode?.trim()) patch.zipCode = params.zipCode.trim();
    if (Object.keys(patch).length > 0) {
      await saveCustomerVerificationExtension(params.userId, patch);
    }
  } catch (err) {
    console.warn("[Checkout Profile Sync] Non-fatal sync error:", err);
  }
}

export async function getVerifiedAuthorNamesMap(names: string[]): Promise<Record<string, boolean>> {
  const uniqueNames = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  if (uniqueNames.length === 0) return {};
  try {
    const matchedUsers = await prisma.user.findMany({
      where: { name: { in: uniqueNames } },
      select: { id: true, name: true, email: true, phone: true },
    });
    const byId = await getVerifiedBadgeMap(matchedUsers);
    const out: Record<string, boolean> = {};
    for (const u of matchedUsers) {
      if (u.name && byId[u.id]) {
        out[u.name.trim().toLowerCase()] = true;
      }
    }
    return out;
  } catch {
    return {};
  }
}
