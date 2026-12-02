import { NextRequest, NextResponse } from "next/server";
import { applyMarketingOptOut } from "@/lib/growth/marketing-opt-out";

export const dynamic = "force-dynamic";

const PAGE = (title: string, message: string) => `<!doctype html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${title} | AI Haat</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#0b0716;color:#f1f5f9}
main{max-width:460px;padding:32px;border-radius:20px;background:#ffffff0f;text-align:center}
h1{font-size:22px;margin:0 0 12px}p{line-height:1.6;color:#cbd5e1;margin:0}a{color:#a78bfa}</style></head>
<body><main><h1>${title}</h1><p>${message}</p><p style="margin-top:20px"><a href="https://aihaat.shop">aihaat.shop</a></p></main></body></html>`;

const OK_MESSAGE = "আপনি সফলভাবে রিমাইন্ডার মেইল থেকে আনসাবস্ক্রাইব করেছেন।";
const INVALID_MESSAGE = "এই লিংকটি সঠিক নয় বা মেয়াদোত্তীর্ণ। কোনো সমস্যা হলে আমাদের সাথে যোগাযোগ করুন।";

function html(body: string, status: number) {
  return new NextResponse(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

/** Browser confirmation page. Token is validated before any change. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) return html(PAGE("Unsubscribe", INVALID_MESSAGE), 400);
  const ok = await applyMarketingOptOut(token).catch(() => false);
  return ok ? html(PAGE("Unsubscribed", OK_MESSAGE), 200) : html(PAGE("Invalid link", INVALID_MESSAGE), 400);
}

/** RFC 8058 one-click endpoint used by mail clients. Returns 200 on success. */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const ok = await applyMarketingOptOut(token).catch(() => false);
  return ok ? new NextResponse("OK", { status: 200 }) : new NextResponse("Invalid", { status: 400 });
}
