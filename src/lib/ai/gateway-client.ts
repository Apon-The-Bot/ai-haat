import {
  getAiGatewaySettingsServer,
  resolveDecryptedApiKey,
} from "./gateway-store";
import type { AiProviderConfig } from "./gateway-types";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOptions {
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export async function callSingleProvider(params: {
  provider: AiProviderConfig;
  apiKey: string;
  modelId: string;
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}): Promise<{ text: string; latencyMs: number }> {
  const {
    provider,
    apiKey,
    modelId,
    messages,
    maxTokens = 600,
    temperature = 0.4,
    timeoutMs = 20000,
  } = params;

  if (!apiKey) {
    throw new Error(`API key is missing for ${provider.name}.`);
  }

  const start = Date.now();
  const baseUrl = provider.baseUrl.replace(/\/+$/, "");

  if (provider.id === "google-gemini" && !baseUrl.endsWith("/openai")) {
    const systemMsg = messages.find((m) => m.role === "system")?.content || "";
    const userMessages = messages.filter((m) => m.role !== "system");
    const url = `${baseUrl}/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents: userMessages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 160)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    if (!text) throw new Error("Gemini returned an empty response.");
    return { text, latencyMs: Date.now() - start };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  if (provider.id === "openrouter") {
    headers["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL || "https://aihaat.shop";
    headers["X-Title"] = "AI Haat Admin";
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model: modelId,
      messages,
      max_tokens: maxTokens,
      temperature,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`${provider.name} HTTP ${res.status}: ${errText.slice(0, 160)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error(`${provider.name} returned an empty response.`);
  return { text, latencyMs: Date.now() - start };
}

export async function executeAiWithFallback(options: CompletionOptions): Promise<{
  text: string;
  providerId: string;
  modelId: string;
  latencyMs: number;
  usedFallback: boolean;
}> {
  const settings = await getAiGatewaySettingsServer();
  const byId = new Map(settings.providers.map((p) => [p.id, p]));

  const candidates: Array<{ provider: AiProviderConfig; modelId: string; isFallback: boolean }> = [];

  const primaryProvider = byId.get(settings.primary.providerId);
  if (primaryProvider?.enabled) {
    candidates.push({
      provider: primaryProvider,
      modelId: settings.primary.modelId?.trim() || primaryProvider.modelId,
      isFallback: false,
    });
  }

  const fallbackProvider = byId.get(settings.fallback.providerId);
  if (fallbackProvider?.enabled && fallbackProvider.id !== primaryProvider?.id) {
    candidates.push({
      provider: fallbackProvider,
      modelId: settings.fallback.modelId?.trim() || fallbackProvider.modelId,
      isFallback: true,
    });
  }

  if (candidates.length === 0) {
    for (const p of settings.providers) {
      if (p.enabled && resolveDecryptedApiKey(p)) {
        candidates.push({ provider: p, modelId: p.modelId, isFallback: false });
      }
    }
  }

  if (candidates.length === 0) {
    throw new Error("No enabled AI gateway provider with an API key is configured.");
  }

  let lastError: unknown;
  for (const candidate of candidates) {
    const apiKey = resolveDecryptedApiKey(candidate.provider);
    if (!apiKey) continue;
    try {
      const result = await callSingleProvider({
        provider: candidate.provider,
        apiKey,
        modelId: candidate.modelId,
        messages: options.messages,
        maxTokens: options.maxTokens,
        temperature: options.temperature,
        timeoutMs: options.timeoutMs,
      });
      return {
        text: result.text,
        providerId: candidate.provider.id,
        modelId: candidate.modelId,
        latencyMs: result.latencyMs,
        usedFallback: candidate.isFallback,
      };
    } catch (err) {
      lastError = err;
      console.warn(`[AI Gateway] ${candidate.provider.id} failed, trying fallback if available:`, err);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All configured AI gateways failed.");
}
