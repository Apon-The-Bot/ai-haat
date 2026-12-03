const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-eval' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://connect.facebook.net https://accounts.google.com https://widget.trustpilot.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  img-src 'self' blob: data: https: https://images.unsplash.com https://via.placeholder.com https://lh3.googleusercontent.com https://www.facebook.com https://www.google-analytics.com https://www.googletagmanager.com;
  font-src 'self' data: https://fonts.gstatic.com;
  connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://connect.facebook.net https://www.facebook.com https://accounts.google.com https://piprapay.com https://api.piprapay.com https://api.telegram.org https://widget.trustpilot.com;
  frame-src 'self' https://accounts.google.com https://www.youtube.com https://piprapay.com https://widget.trustpilot.com;
  form-action 'self' https://accounts.google.com https://piprapay.com;
  frame-ancestors 'none';
  object-src 'none';
  worker-src 'self';
  manifest-src 'self';
  base-uri 'self';
  upgrade-insecure-requests;
`.replace(/\s{2,}/g, ' ').trim();

const NO_STORE_HEADER = {
  key: "Cache-Control",
  value: "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
};

const NOINDEX_HEADER = {
  key: "X-Robots-Tag",
  value: "noindex, nofollow, noarchive",
};

const PRIVATE_NOINDEX_ROUTES = [
  "/api/:path*",
  "/admin",
  "/admin/:path*",
  "/dashboard/:path*",
  "/staff/:path*",
  "/checkout/:path*",
  "/cart/:path*",
  "/wallet/:path*",
  "/auth/:path*",
  "/login",
  "/unsubscribe/:path*",
  "/gift/:path*",
  "/order-success",
  "/payment/:path*",
];

const PRIVATE_NO_STORE_ROUTES = [
  "/api/:path*",
  "/admin",
  "/admin/:path*",
  "/dashboard/:path*",
  "/staff/:path*",
  "/checkout/:path*",
  "/wallet/:path*",
  "/auth/:path*",
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep WebSocket optional native bindings outside webpack's module wrappers.
  serverExternalPackages: ["@whiskeysockets/baileys", "ws", "bufferutil", "utf-8-validate"],
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  // Gzip/Brotli for HTML, CSS, JS, JSON, SVG and XML. Already-compressed images are not re-compressed.
  compress: true,
  poweredByHeader: false,
  experimental: {
    // Shared hosting has a limited process and thread budget during prerendering.
    cpus: 1,
  },
  images: {
    formats: ["image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "via.placeholder.com",
      },
      {
        protocol: "https",
        hostname: "aihaat.shop",
      },
    ],
  },
  // Real HTTP 308s. Page-level redirect() streams a 200 + meta refresh because of the root loading.tsx.
  async redirects() {
    const legacyPolicyAliases = [
      "cancellation-policy",
      "delivery-policy",
      "refund-policy",
      "subscription-policy",
      "terms-and-conditions",
    ].map((slug) => ({ source: `/${slug}`, destination: `/legal/${slug}`, permanent: true }));

    // Keep in sync with CATEGORIES in src/data/products.ts (the /shop page also redirects as a fallback).
    const categoryKeys = [
      "Best Product", "Best Selling", "AI Tools", "Developer & Coding AI", "Virtual Cards & Finance",
      "Design & Creative", "Cloud Hosting & DevOps", "LLM APIs & AI Credits", "Productivity & Business SaaS",
      "Software & PC Keys", "Digital Accounts, Proxy & eSIM", "VPN & Security", "Education & Learning",
      "OTT & Streaming", "Music & Audio", "Gift Cards & Gaming",
    ];
    const toSlug = (key) =>
      key.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const categoryRedirects = categoryKeys.map((key) => ({
      source: "/shop",
      has: [{ type: "query", key: "category", value: `^${escapeRegex(key)}$` }],
      missing: [{ type: "query", key: "q" }, { type: "query", key: "max" }],
      destination: `/category/${toSlug(key)}`,
      permanent: true,
    }));

    return [...legacyPolicyAliases, ...categoryRedirects];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // CSP_MODE=enforce (default) | report-only | off. Use report-only to observe violations first.
          ...(process.env.CSP_MODE === "off"
            ? []
            : [{
                key: process.env.CSP_MODE === "report-only" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy",
                value: cspHeader,
              }]),
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [{ key: "Content-Type", value: "application/manifest+json; charset=utf-8" }],
      },
      // Service worker must always be revalidated, and may control the whole origin.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      // Scope no-store and X-Robots-Tag strictly to private, transactional, and API routes
      ...PRIVATE_NO_STORE_ROUTES.map((source) => ({
        source,
        headers: [NO_STORE_HEADER],
      })),
      ...PRIVATE_NOINDEX_ROUTES.map((source) => ({
        source,
        headers: [NOINDEX_HEADER],
      })),
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
            {
              source: "/images/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=86400",
                },
              ],
            },
            {
              source: "/brands/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=86400",
                },
              ],
            },
            {
              source: "/uploads/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
    ];
  },
};

export default nextConfig;
