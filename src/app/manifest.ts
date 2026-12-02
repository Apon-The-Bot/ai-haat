import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI Haat — AI Tools & Digital Marketplace",
    short_name: "AI Haat",
    description:
      "Shop AI tools, software subscriptions, VPNs and digital products in Bangladesh with BDT payment options.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#FC5C03",
    lang: "bn",
    icons: [
      {
        src: "/images/logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
