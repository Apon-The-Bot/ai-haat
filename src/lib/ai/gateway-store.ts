import { prisma } from "@/lib/prisma";
import { decryptCredential, encryptCredential } from "@/lib/mfa/crypto";
import {
  DEFAULT_AI_GATEWAY_SETTINGS,
  DEFAULT_PROVIDERS,
  DEFAULT_SYSTEM_PROMPT,
  maskApiKey,
  type AiGatewaySettings,
  type AiProviderConfig,
} from "./gateway-types";

const AI_SETTINGS_KEY = "ai_gateway_settings_v1";

function safeDecrypt(encrypted?: string): string {
  if (!encrypted) return "";
  try {
    return decryptCredential(encrypted);
  } catch {
    return "";
  }
}

function safeEncrypt(plaintext: string): string {
  try {
    return encryptCredential(plaintext);
  } catch {
    // Fallback if MFA_ENCRYPTION_KEY is absent in local dev
    return plaintext;
  }
}

function mergeWithDefaults(stored: Partial<AiGatewaySettings> | null): AiGatewaySettings {
  const storedList = Array.isArray(stored?.providers) ? stored.providers : [];
  const byId = new Map(storedList.map((p) => [p.id, p]));

  const builtins = DEFAULT_PROVIDERS.map((def) => {
    const existing = byId.get(def.id);
    return {
      ...def,
      enabled: existing?.enabled ?? def.enabled,
      baseUrl: existing?.baseUrl || def.baseUrl,
      modelId: existing?.modelId || def.modelId,
      apiKeyEncrypted: existing?.apiKeyEncrypted,
    };
  });

  const customs = storedList
    .filter((p) => p.isCustom && !DEFAULT_PROVIDERS.some((d) => d.id === p.id))
    .map((p) => ({
      ...p,
      isCustom: true,
    }));

  return {
    providers: [...builtins, ...customs],
    primary: stored?.primary?.providerId ? stored.primary : DEFAULT_AI_GATEWAY_SETTINGS.primary,
    fallback: stored?.fallback?.providerId ? stored.fallback : DEFAULT_AI_GATEWAY_SETTINGS.fallback,
    systemPrompt: stored?.systemPrompt?.trim() ? stored.systemPrompt : DEFAULT_SYSTEM_PROMPT,
  };
}

export async function getAiGatewaySettingsServer(): Promise<AiGatewaySettings> {
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: AI_SETTINGS_KEY } });
    if (!row?.value) return DEFAULT_AI_GATEWAY_SETTINGS;
    return mergeWithDefaults(JSON.parse(row.value) as Partial<AiGatewaySettings>);
  } catch {
    return DEFAULT_AI_GATEWAY_SETTINGS;
  }
}

export async function getAiGatewaySettingsMasked(): Promise<AiGatewaySettings> {
  const full = await getAiGatewaySettingsServer();
  return {
    ...full,
    providers: full.providers.map((p) => {
      const plain = safeDecrypt(p.apiKeyEncrypted);
      return {
        id: p.id,
        name: p.name,
        isCustom: p.isCustom,
        enabled: p.enabled,
        baseUrl: p.baseUrl,
        modelId: p.modelId,
        hasKey: Boolean(plain),
        maskedKey: plain ? maskApiKey(plain) : "",
      };
    }),
  };
}

export function resolveDecryptedApiKey(provider: AiProviderConfig): string {
  if (provider.apiKey && !provider.apiKey.includes("••••")) {
    return provider.apiKey.trim();
  }
  return safeDecrypt(provider.apiKeyEncrypted);
}

export async function saveAiGatewaySettings(incoming: AiGatewaySettings): Promise<AiGatewaySettings> {
  const existing = await getAiGatewaySettingsServer();
  const existingById = new Map(existing.providers.map((p) => [p.id, p]));

  const providers: AiProviderConfig[] = (incoming.providers || []).map((p) => {
    const prev = existingById.get(p.id);
    let apiKeyEncrypted = prev?.apiKeyEncrypted;

    if (typeof p.apiKey === "string") {
      const trimmed = p.apiKey.trim();
      if (trimmed === "__CLEAR__") {
        apiKeyEncrypted = undefined;
      } else if (trimmed && !trimmed.includes("••••")) {
        apiKeyEncrypted = safeEncrypt(trimmed);
      }
    }

    return {
      id: p.id,
      name: p.name.trim() || p.id,
      isCustom: Boolean(p.isCustom),
      enabled: Boolean(p.enabled),
      baseUrl: p.baseUrl.trim(),
      modelId: p.modelId.trim(),
      apiKeyEncrypted,
    };
  });

  const payload: AiGatewaySettings = {
    providers,
    primary: incoming.primary?.providerId ? incoming.primary : DEFAULT_AI_GATEWAY_SETTINGS.primary,
    fallback: incoming.fallback?.providerId ? incoming.fallback : DEFAULT_AI_GATEWAY_SETTINGS.fallback,
    systemPrompt: incoming.systemPrompt?.trim() || DEFAULT_SYSTEM_PROMPT,
  };

  await prisma.siteSetting.upsert({
    where: { key: AI_SETTINGS_KEY },
    create: { key: AI_SETTINGS_KEY, value: JSON.stringify(payload) },
    update: { value: JSON.stringify(payload) },
  });

  return getAiGatewaySettingsMasked();
}
