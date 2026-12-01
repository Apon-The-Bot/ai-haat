export type BuiltinAiProviderId = "groq" | "openrouter" | "google-gemini" | "openai";

export interface AiProviderConfig {
  id: string;
  name: string;
  isCustom?: boolean;
  enabled: boolean;
  baseUrl: string;
  modelId: string;
  hasKey?: boolean;
  maskedKey?: string;
  /** Write-only when saving from client; never returned from server */
  apiKey?: string;
  /** Stored server-side only (AES-256-GCM via encryptCredential) */
  apiKeyEncrypted?: string;
}

export interface AiGatewaySelection {
  providerId: string;
  modelId?: string;
}

export interface AiGatewaySettings {
  providers: AiProviderConfig[];
  primary: AiGatewaySelection;
  fallback: AiGatewaySelection;
  systemPrompt: string;
}

export const DEFAULT_SYSTEM_PROMPT = `You are an expert e-commerce copywriter and SEO / AEO (Answer Engine Optimization) / GEO (Generative Engine Optimization) strategist for AI Haat, a trusted digital software, SaaS, and AI subscription storefront in Bangladesh.

Core Writing & Optimization Guidelines:
- Clarity & Trust: Emphasize instant/fast digital delivery, authentic subscriptions, clear warranty & replacement terms, and bKash/Nagad local payment convenience in Bangladesh.
- SEO: Place primary and long-tail buyer keywords naturally without stuffing. Keep Meta Titles <= 60 chars and Meta Descriptions <= 155 chars.
- AEO (Featured Snippets & Direct Answers): Write concise, factual, self-contained 40-60 word direct answers and scannable bullet points.
- GEO (ChatGPT, Gemini, Perplexity, AI Overviews): Clearly state product entities, plan tiers, validity periods, supported devices, and factual specifications so AI engines can accurately cite the listing.
- Bilingual Excellence: When writing Bangla, use natural, fluent, persuasive Bangladeshi Bangla (not robotic literal translation) while preserving technical terms in clean English/Bangla.`;

export const DEFAULT_PROVIDERS: AiProviderConfig[] = [
  {
    id: "groq",
    name: "Groq",
    enabled: true,
    baseUrl: "https://api.groq.com/openai/v1",
    modelId: "llama-3.1-8b-instant",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    enabled: false,
    baseUrl: "https://openrouter.ai/api/v1",
    modelId: "anthropic/claude-3.5-sonnet",
  },
  {
    id: "google-gemini",
    name: "Google Gemini",
    enabled: false,
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    modelId: "gemini-2.5-flash",
  },
  {
    id: "openai",
    name: "OpenAI",
    enabled: false,
    baseUrl: "https://api.openai.com/v1",
    modelId: "gpt-4o-mini",
  },
];

export const DEFAULT_AI_GATEWAY_SETTINGS: AiGatewaySettings = {
  providers: DEFAULT_PROVIDERS,
  primary: { providerId: "groq", modelId: "llama-3.1-8b-instant" },
  fallback: { providerId: "google-gemini", modelId: "gemini-2.5-flash" },
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
};

export function maskApiKey(rawKey: string): string {
  const clean = rawKey.trim();
  if (!clean) return "";
  if (clean.length <= 8) return "••••••••";
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}
