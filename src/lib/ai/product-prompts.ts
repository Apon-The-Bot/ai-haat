export type AiAssistAction =
  | "ghost"
  | "polish"
  | "sync_lang"
  | "slug"
  | "category"
  | "tiers"
  | "alt_text"
  | "seo_meta"
  | "faqs";

export type PolishMode = "seo_aeo_geo" | "persuasive" | "expand" | "grammar";

export interface ProductContextPayload {
  title?: string;
  category?: string;
  productType?: string;
  shortDesc?: string;
  descriptionBangla?: string;
  descriptionEnglish?: string;
  warrantyDays?: number;
  field?: string;
  currentText?: string;
  polishMode?: PolishMode;
  direction?: "bn_to_en" | "en_to_bn";
  categories?: string[];
  imageUrl?: string;
}

export function buildAssistPrompt(action: AiAssistAction, ctx: ProductContextPayload): {
  prompt: string;
  maxTokens: number;
  temperature: number;
} {
  const baseInfo = `Product: "${ctx.title || "Digital Product"}" | Category: "${ctx.category || "Digital"}" | Type: "${ctx.productType || "SUBSCRIPTION"}"`;

  switch (action) {
    case "ghost":
      return {
        maxTokens: 45,
        temperature: 0.3,
        prompt: `${baseInfo}
Field: "${ctx.field || "text"}"
Current text typed by user:
"""${ctx.currentText || ""}"""

Continue naturally from the exact end of the current text with 5-18 helpful words (in the same language as the field/current text). Output ONLY the continuation suffix to append directly (no quotes, no explanation, do not repeat the existing text).`,
      };

    case "polish": {
      const modeInstructions: Record<PolishMode, string> = {
        seo_aeo_geo:
          "Optimize for SEO, AEO & GEO: clear product entities, direct factual answers, scannable bullet points, natural semantic keywords.",
        persuasive:
          "Make persuasive & trust-building: emphasize value, instant/reliable delivery, authentic warranty, and buyer confidence without spammy hype.",
        expand:
          "Expand these rough notes into a complete, well-structured, high-converting digital product description with key features and usage highlights.",
        grammar:
          "Fix grammar, spelling, punctuation, and clean formatting while preserving the original meaning and language.",
      };
      return {
        maxTokens: 700,
        temperature: 0.4,
        prompt: `${baseInfo}
Field: "${ctx.field || "description"}"
Task: ${modeInstructions[ctx.polishMode || "seo_aeo_geo"]}
Keep the output in the same language as the input (Bangla if Bangla field/text, English otherwise). Return ONLY the polished text.
Input:
"""${ctx.currentText || ctx.shortDesc || ctx.title || ""}"""`,
      };
    }

    case "sync_lang": {
      const isBnToEn = ctx.direction === "bn_to_en";
      return {
        maxTokens: 800,
        temperature: 0.35,
        prompt: `${baseInfo}
Adapt the following product description naturally into ${isBnToEn ? "fluent, natural e-commerce English" : "fluent, natural Bangladeshi Bangla (not robotic literal translation)"}.
Preserve ALL technical specs, validity periods, warranty terms, bullet formatting, and SEO/AEO/GEO clarity. Return ONLY the adapted text.
Source:
"""${ctx.currentText || ""}"""`,
      };
    }

    case "slug":
      return {
        maxTokens: 30,
        temperature: 0.2,
        prompt: `Generate a clean, keyword-rich lowercase URL slug (letters, numbers, hyphens only, e.g. chatgpt-plus-1-month-bd) for: "${ctx.title || ""}" (${ctx.category || ""}). Output ONLY the slug.`,
      };

    case "category":
      return {
        maxTokens: 30,
        temperature: 0.1,
        prompt: `Choose the SINGLE best matching category from this exact list for "${ctx.title || ""}":
${(ctx.categories || []).join(", ")}
Return ONLY the exact category name from the list.`,
      };

    case "tiers":
      return {
        maxTokens: 400,
        temperature: 0.35,
        prompt: `${baseInfo}
Recommend 3 standard market variations (e.g. 1 Month, 6 Months, 1 Year or Shared vs Personal) with sensible BDT regular & sale prices ending in 9 for Bangladesh.
Return STRICT JSON array only: [{"name":"...","regularPriceBDT":499,"salePriceBDT":399,"warrantyDays":30}]`,
      };

    case "alt_text":
      return {
        maxTokens: 60,
        temperature: 0.3,
        prompt: `${baseInfo}
Write a concise, descriptive SEO image alt text (<= 115 characters) for this product thumbnail/gallery image (include product name + Bangladesh digital store context). Output ONLY the alt text.`,
      };

    case "seo_meta":
      return {
        maxTokens: 320,
        temperature: 0.35,
        prompt: `${baseInfo}
Short Desc: "${ctx.shortDesc || ""}"
Generate SEO+AEO+GEO metadata for Bangladesh buyers.
Return STRICT JSON only:
{"seoTitle":"<= 60 chars title","seoDescription":"<= 155 chars crisp meta description","seoKeywords":"comma separated primary, long-tail, and Bangladesh buyer intent keywords"}`,
      };

    case "faqs":
      return {
        maxTokens: 700,
        temperature: 0.35,
        prompt: `${baseInfo}
Warranty: ${ctx.warrantyDays ?? 30} days | Summary: "${ctx.shortDesc || ctx.descriptionEnglish || ""}"
Generate 4 concise AEO & GEO Direct-Answer FAQs (40-60 words per answer, factual, clear entities, covering delivery, warranty, supported devices, and payment/features).
Return STRICT JSON array only: [{"question":"...","answer":"..."}]`,
      };
  }
}
