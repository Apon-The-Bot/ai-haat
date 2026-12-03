import type { Metadata, Viewport } from "next";
import { Hind_Siliguri, Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import ServiceWorkerRegister from "@/components/pwa/ServiceWorkerRegister";
import { SITE_URL } from "@/lib/seo";
import { validateEnv } from "@/lib/validate-env";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-next-jakarta",
});
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-next-inter",
});
const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-next-hind",
});

// Validate all required environment variables on server startup
validateEnv();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AI Haat (এআই হাট) — AI Tools, Software & Digital Products in Bangladesh",
    template: "%s | AI Haat",
  },
  description:
    "Shop AI tools, software subscriptions, VPNs and digital products for work, learning and creating in Bangladesh.",
  keywords: [
    "AI Tools Bangladesh",
    "ChatGPT Plus buy BD",
    "Claude Pro bKash",
    "Midjourney subscription BD",
    "Windows 11 Pro Retail Key BD",
    "Office 365 Genuine BD",
    "NordVPN buy BD",
    "Google One 2TB BD",
    "Digital Goods Bangladesh",
    "AI Haat",
  ],
  authors: [{ name: "AI Haat Engineering Team", url: SITE_URL }],
  creator: "AI Haat",
  publisher: "AI Haat",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    types: {
      "application/rss+xml": [
        { url: `${SITE_URL}/feed.xml`, title: "AI Haat RSS Feed" },
      ],
      "application/feed+json": [
        { url: `${SITE_URL}/feed.json`, title: "AI Haat JSON Feed" },
      ],
    },
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "AI Haat — Premium Digital Products & AI Marketplace in Bangladesh",
    description:
      "Instant delivery of ChatGPT Plus, Claude, Midjourney, Windows Keys, VPNs, and OTT subscriptions in BDT with bKash & Nagad.",
    url: SITE_URL,
    siteName: "AI Haat",
    images: [
      {
        url: "/images/og-image.png",
        width: 1200,
        height: 630,
        alt: "AI Haat Marketplace",
      },
    ],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Haat — Premium Digital Products & Software Marketplace",
    description:
      "Get verified software licenses, AI subscriptions, and developer tools in Bangladesh with instant delivery in BDT.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=5", sizes: "16x16 32x32 48x48 64x64" },
      { url: "/icons/icon-192.png?v=5", type: "image/png", sizes: "192x192" },
    ],
    shortcut: ["/favicon.ico?v=5"],
    apple: [{ url: "/apple-touch-icon.png?v=5", sizes: "180x180", type: "image/png" }],
  },
};

// Next.js metadata API: theme colour belongs in the viewport export, not in metadata.
export const viewport: Viewport = {
  themeColor: "#FC5C03",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={`${jakarta.variable} ${inter.variable} ${hindSiliguri.variable}`}>
      <body className="min-h-screen flex flex-col justify-between bg-white text-[#1A1D26] selection:bg-[#FC5C03] selection:text-white font-sans">
        <Providers>{children}</Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
