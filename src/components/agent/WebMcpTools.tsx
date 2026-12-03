"use client";

import { useEffect } from "react";

interface ModelContextTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<{ content: Array<{ type: "text"; text: string }> }>;
}

interface ModelContextApi {
  registerTool: (tool: ModelContextTool) => unknown;
}

const textResult = (text: string) => ({ content: [{ type: "text" as const, text }] });

/**
 * Registers site actions for in-browser agents (WebMCP) on page load.
 * Browsers without navigator.modelContext are unaffected.
 */
export function WebMcpTools() {
  useEffect(() => {
    const api = (navigator as Navigator & { modelContext?: ModelContextApi }).modelContext;
    if (!api || typeof api.registerTool !== "function") return;

    const origin = window.location.origin;
    const tools: ModelContextTool[] = [
      {
        name: "search_products",
        description: "Search AI Haat digital products (AI tools, software subscriptions, VPNs, gift cards) and open the results.",
        inputSchema: {
          type: "object",
          properties: { query: { type: "string", description: "Product name or category, e.g. ChatGPT Plus" } },
          required: ["query"],
        },
        execute: async (input) => {
          const query = String(input.query || "").trim();
          const url = `${origin}/shop${query ? `?q=${encodeURIComponent(query)}` : ""}`;
          window.location.assign(url);
          return textResult(`Opening search results: ${url}`);
        },
      },
      {
        name: "open_product",
        description: "Open a product page by its slug (for example chatgpt-plus-subscription).",
        inputSchema: {
          type: "object",
          properties: { slug: { type: "string", description: "Product slug from the shop URL" } },
          required: ["slug"],
        },
        execute: async (input) => {
          const slug = String(input.slug || "").trim().replace(/[^a-z0-9-]/gi, "");
          const url = `${origin}/product/${slug}`;
          window.location.assign(url);
          return textResult(`Opening product: ${url}`);
        },
      },
      {
        name: "track_order",
        description: "Open the order tracking page where a customer can check an order's status.",
        inputSchema: { type: "object", properties: {} },
        execute: async () => {
          window.location.assign(`${origin}/order-tracking`);
          return textResult("Opening order tracking.");
        },
      },
      {
        name: "view_deals",
        description: "Open the deals page with products currently on sale.",
        inputSchema: { type: "object", properties: {} },
        execute: async () => {
          window.location.assign(`${origin}/deals`);
          return textResult("Opening deals.");
        },
      },
    ];

    for (const tool of tools) {
      try {
        api.registerTool(tool);
      } catch {
        // A rejected registration must not break the page.
      }
    }
  }, []);

  return null;
}
