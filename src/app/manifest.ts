import type { MetadataRoute } from "next";

// Served at /manifest.webmanifest with application/manifest+json by the Next.js metadata route.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI Haat",
    short_name: "AI Haat",
    description: "AI tools, software subscriptions and digital products in Bangladesh with BDT payment.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "bn",
    dir: "ltr",
    background_color: "#ffffff",
    theme_color: "#FC5C03",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
