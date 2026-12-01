"use client";

/* eslint-disable @next/next/no-img-element */

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

interface BrandLogo {
  id: string;
  name: string;
  iconUrl: string;
  tintSlate?: boolean;
}

const BRAND_LOGOS: BrandLogo[] = [
  { id: "openai", name: "OpenAI", iconUrl: "https://cdn.simpleicons.org/openai/475569" },
  { id: "canva", name: "Canva", iconUrl: "https://cdn.simpleicons.org/canva/475569" },
  { id: "netflix", name: "Netflix", iconUrl: "https://cdn.simpleicons.org/netflix/475569" },
  {
    id: "capcut",
    name: "CapCut",
    iconUrl: "https://upload.wikimedia.org/wikipedia/commons/a/a0/Capcut-icon.svg",
    tintSlate: true,
  },
  { id: "google", name: "Google", iconUrl: "https://cdn.simpleicons.org/google/475569" },
  { id: "anthropic", name: "Anthropic (Claude)", iconUrl: "https://cdn.simpleicons.org/anthropic/475569" },
  { id: "nordvpn", name: "NordVPN", iconUrl: "https://cdn.simpleicons.org/nordvpn/475569" },
  {
    id: "microsoft",
    name: "Microsoft",
    iconUrl: "https://upload.wikimedia.org/wikipedia/commons/4/44/Microsoft_logo.svg",
    tintSlate: true,
  },
  { id: "youtube", name: "YouTube", iconUrl: "https://cdn.simpleicons.org/youtube/475569" },
  { id: "spotify", name: "Spotify", iconUrl: "https://cdn.simpleicons.org/spotify/475569" },
  {
    id: "prime-video",
    name: "Prime Video",
    iconUrl: "https://upload.wikimedia.org/wikipedia/commons/1/11/Amazon_Prime_Video_logo.svg",
    tintSlate: true,
  },
  { id: "grammarly", name: "Grammarly", iconUrl: "https://cdn.simpleicons.org/grammarly/475569" },
  { id: "elevenlabs", name: "ElevenLabs", iconUrl: "https://cdn.simpleicons.org/elevenlabs/475569" },
  { id: "cursor", name: "Cursor", iconUrl: "https://cdn.simpleicons.org/cursor/475569" },
  { id: "telegram", name: "Telegram", iconUrl: "https://cdn.simpleicons.org/telegram/475569" },
];

const SLATE_TINT_FILTER =
  "brightness(0) saturate(100%) invert(33%) sepia(13%) saturate(750%) hue-rotate(176deg) brightness(93%) contrast(88%)";

export function Partners() {
  const { language } = useLanguage();
  const isBn = language === "bn";
  const track = [...BRAND_LOGOS, ...BRAND_LOGOS];

  return (
    <section className="border-t border-[#E8E8EE] bg-white py-10 sm:py-12 overflow-hidden">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 text-center">
        <p className="text-xs sm:text-sm font-medium text-[#6B7280] tracking-tight">
          {isBn
            ? "জনপ্রিয় অফিশিয়াল ডিজিটাল প্ল্যাটফর্ম ও সাবস্ক্রিপশনসমূহ"
            : "Trusted digital platforms & official subscriptions"}
        </p>

        <div className="relative mt-7 overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-white to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-white to-transparent" />

          <div
            className="flex w-max items-center gap-12 sm:gap-16 hover:[animation-play-state:paused]"
            style={{
              animation: "marquee-left 42s linear infinite",
              willChange: "transform",
            }}
          >
            {track.map((brand, idx) => (
              <div
                key={`${brand.id}-${idx}`}
                className="inline-flex shrink-0 items-center gap-2.5 opacity-75 transition-opacity duration-200 hover:opacity-100"
                title={brand.name}
              >
                <img
                  src={brand.iconUrl}
                  alt={brand.name}
                  loading="lazy"
                  decoding="async"
                  className="h-5 w-5 sm:h-6 sm:w-6 object-contain"
                  style={{
                    filter: brand.tintSlate
                      ? SLATE_TINT_FILTER
                      : "grayscale(100%) contrast(1.1)",
                  }}
                />
                <span className="text-sm font-semibold text-[#475569] tracking-tight whitespace-nowrap">
                  {brand.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes marquee-left {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
      `}</style>
    </section>
  );
}
