import { NextResponse } from "next/server";
import { requireAdmin, requireAdminMfa } from "@/lib/auth-guard";
import {
  getAiGatewaySettingsMasked,
  getAiGatewaySettingsServer,
  resolveDecryptedApiKey,
  saveAiGatewaySettings,
} from "@/lib/ai/gateway-store";
import { callSingleProvider } from "@/lib/ai/gateway-client";
import type { AiGatewaySettings, AiProviderConfig } from "@/lib/ai/gateway-types";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }
  const settings = await getAiGatewaySettingsMasked();
  return NextResponse.json({ ok: true, settings });
}

export async function PUT(req: Request) {
  const auth = await requireAdminMfa();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false, message: "Admin MFA verification required." }, { status: 403 });
  }
  try {
    const body = (await req.json()) as AiGatewaySettings;
    const saved = await saveAiGatewaySettings(body);
    return NextResponse.json({ ok: true, settings: saved });
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid AI settings payload." }, { status: 400 });
  }
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      providerId: string;
      name?: string;
      baseUrl?: string;
      apiKey?: string;
      modelId?: string;
    };

    const serverSettings = await getAiGatewaySettingsServer();
    const existing = serverSettings.providers.find((p) => p.id === body.providerId);

    const provider: AiProviderConfig = {
      id: body.providerId,
      name: body.name || existing?.name || body.providerId,
      enabled: true,
      baseUrl: body.baseUrl?.trim() || existing?.baseUrl || "",
      modelId: body.modelId?.trim() || existing?.modelId || "",
      apiKey: body.apiKey,
      apiKeyEncrypted: existing?.apiKeyEncrypted,
    };

    const resolvedKey = resolveDecryptedApiKey(provider);
    if (!resolvedKey) {
      return NextResponse.json({ ok: false, message: "API key is required to test connection." }, { status: 400 });
    }
    if (!provider.baseUrl || !provider.modelId) {
      return NextResponse.json({ ok: false, message: "Base URL and Model ID are required." }, { status: 400 });
    }

    const result = await callSingleProvider({
      provider,
      apiKey: resolvedKey,
      modelId: provider.modelId,
      messages: [{ role: "user", content: "Reply with OK only." }],
      maxTokens: 10,
      temperature: 0,
      timeoutMs: 12000,
    });

    return NextResponse.json({
      ok: true,
      latencyMs: result.latencyMs,
      model: provider.modelId,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "Connection test failed." },
      { status: 400 }
    );
  }
}
