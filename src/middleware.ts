import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isSameOriginMutation } from "@/lib/security/csrf";

/**
 * Global Edge Middleware
 * 1. Enforces strict Same-Origin CSRF validation across all Administrative & Mutation API routes
 * 2. Blocks cross-site unauthorized state-changing requests
 */
export function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  // Homepage for agents: Markdown on request, and Link headers that point to the agent-readable indexes.
  if (pathname === "/") {
    const accept = req.headers.get("accept") || "";
    if (accept.includes("text/markdown")) {
      const url = req.nextUrl.clone();
      url.pathname = "/api/agent/home";
      const rewritten = NextResponse.rewrite(url);
      rewritten.headers.set("Vary", "Accept");
      return rewritten;
    }
    const res = NextResponse.next();
    res.headers.set(
      "Link",
      '</llms.txt>; rel="describedby"; type="text/markdown", </api/agent/home>; rel="alternate"; type="text/markdown"'
    );
    res.headers.set("Vary", "Accept");
    return res;
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-admin-path", pathname + req.nextUrl.search);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protect administrative mutation endpoints against Cross-Site Request Forgery (CSRF)
  if (pathname.startsWith("/api/admin")) {
    const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method.toUpperCase());
    if (isMutation && !isSameOriginMutation(req)) {
      return NextResponse.json(
        {
          success: false,
          error: "CSRF validation failed: Cross-origin administrative mutations are forbidden.",
          code: "CSRF_FORBIDDEN",
        },
        { status: 403 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/api/admin/:path*",
    "/admin/:path*",
  ],
};
