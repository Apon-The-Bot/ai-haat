import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guard";
import { executeAiWithFallback } from "@/lib/ai/gateway-client";
import { getAiGatewaySettingsServer } from "@/lib/ai/gateway-store";
import {
  buildAssistPrompt,
  type AiAssistAction,
  type ProductContextPayload,
} from "@/lib/ai/product-prompts";

export const dynamic = "force-dynamic";

function extractJson(raw: string): unknown {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (!("user" in auth)) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action: AiAssistAction;
      context?: ProductContextPayload;
    };

    if (!body?.action) {
      return NextResponse.json({ ok: false, message: "AI action is required." }, { status: 400 });
    }

    const settings = await getAiGatewaySettingsServer();
    const { prompt, maxTokens, temperature } = buildAssistPrompt(body.action, body.context || {});

    const result = await executeAiWithFallback({
      messages: [
        { role: "system", content: settings.systemPrompt },
        { role: "user", content: prompt },
      ],
      maxTokens,
      temperature,
      timeoutMs: body.action === "ghost" ? 6000 : 20000,
    });

    if (body.action === "tiers" || body.action === "seo_meta" || body.action === "faqs") {
      try {
        const parsed = extractJson(result.text);
        return NextResponse.json({
          ok: true,
          data: parsed,
          providerId: result.providerId,
          modelId: result.modelId,
          latencyMs: result.latencyMs,
          usedFallback: result.usedFallback,
        });
      } catch {
        return NextResponse.json(
          { ok: false, message: "AI returned invalid structured JSON. Please retry." },
          { status: 422 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      text: result.text,
      providerId: result.providerId,
      modelId: result.modelId,
      latencyMs: result.latencyMs,
      usedFallback: result.usedFallback,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "AI assist request failed." },
      { status: 502 }
    );
  }
}
