import React from "react";
import type { Metadata } from "next";
import { OrderTrackingClient } from "@/components/order-tracking/OrderTrackingClient";
import { SITE_URL, safeJsonLd, buildWebPageJsonLd } from "@/lib/seo";

const canonicalUrl = `${SITE_URL}/order-tracking`;

export const metadata: Metadata = {
  title: "Track Order & Real-Time Delivery Status | AI Haat",
  description:
    "Track your AI Haat order delivery in real time using your Order ID or phone number. Instant digital fulfillment updates.",
  alternates: {
    canonical: canonicalUrl,
  },
  openGraph: {
    title: "Order Tracking & Delivery Status | AI Haat",
    description: "Track your AI Haat order delivery in real time using your Order ID or phone number.",
    url: canonicalUrl,
    siteName: "AI Haat",
    images: [{ url: "/images/og-image.png", width: 1200, height: 630, alt: "AI Haat Order Tracking" }],
    locale: "bn_BD",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Order Tracking | AI Haat BD",
    description: "Track your AI Haat order delivery status in real time.",
    images: ["/images/og-image.png"],
    creator: "@aihaat_bd",
  },
};

export default function OrderTrackingPage() {
  const trackingSchema = buildWebPageJsonLd({
    name: "AI Haat Order Tracking & Delivery Status",
    url: canonicalUrl,
    description: "Real-time delivery status and tracking for AI Haat orders.",
    breadcrumbs: [
      { name: "Home", url: SITE_URL },
      { name: "Order Tracking", url: canonicalUrl },
    ],
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(trackingSchema),
        }}
      />
      <OrderTrackingClient />
    </>
  );
}
