import { prisma } from "@/lib/prisma";
import {
  DEFAULT_TRUSTPILOT_SETTINGS,
  normalizeTrustpilotSettings,
  TRUSTPILOT_SETTING_KEY,
  type TrustpilotSettings,
} from "./trustpilot-shared";

export { DEFAULT_TRUSTPILOT_SETTINGS, type TrustpilotSettings };

export async function getTrustpilotSettings(): Promise<TrustpilotSettings> {
  try {
    const row = await prisma.siteSetting.findUnique({
      where: { key: TRUSTPILOT_SETTING_KEY },
    });
    if (!row?.value) return { ...DEFAULT_TRUSTPILOT_SETTINGS };
    const parsed = JSON.parse(row.value) as Partial<TrustpilotSettings>;
    return normalizeTrustpilotSettings(parsed);
  } catch {
    return { ...DEFAULT_TRUSTPILOT_SETTINGS };
  }
}

export async function saveTrustpilotSettings(input: Partial<TrustpilotSettings>): Promise<TrustpilotSettings> {
  const normalized = normalizeTrustpilotSettings(input);
  await prisma.siteSetting.upsert({
    where: { key: TRUSTPILOT_SETTING_KEY },
    create: { key: TRUSTPILOT_SETTING_KEY, value: JSON.stringify(normalized) },
    update: { value: JSON.stringify(normalized) },
  });
  return normalized;
}
