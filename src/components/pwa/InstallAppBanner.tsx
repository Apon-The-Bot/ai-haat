"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { X, Download, Share2 } from "@/components/animated-icons/lucide";
import { useLanguage } from "@/context/LanguageContext";

/** Chrome/Edge/Samsung Internet fire this before showing their own install UI. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const VISITS_KEY = "aihaat_pwa_visits";
const DISMISSED_KEY = "aihaat_pwa_dismissed_until";
const DISMISS_FOR_MS = 14 * 24 * 60 * 60 * 1000; // two weeks
const SHOW_AFTER_MS = 6000;
const AUTO_HIDE_MS = 15000;
const MIN_VISITS = 2; // returning visitors only: first-timers are still deciding to trust the store

const HIDDEN_PREFIXES = ["/admin", "/staff", "/checkout", "/payment", "/order-success", "/login", "/auth"];

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

export function InstallAppBanner() {
  const pathname = usePathname() || "/";
  const { language } = useLanguage();
  const isBn = language === "bn";
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [mode, setMode] = useState<"android" | "ios" | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!window.matchMedia("(max-width: 767px)").matches || isStandalone()) return;
    let eligible = false;
    try {
      let visits = Number(localStorage.getItem(VISITS_KEY)) || 0;
      if (!sessionStorage.getItem(VISITS_KEY)) {
        // Count one visit per browser session.
        visits += 1;
        localStorage.setItem(VISITS_KEY, String(visits));
        sessionStorage.setItem(VISITS_KEY, "1");
      }
      eligible = visits >= MIN_VISITS;
      const dismissedUntil = Number(localStorage.getItem(DISMISSED_KEY)) || 0;
      if (Date.now() < dismissedUntil) eligible = false;
    } catch {
      return;
    }
    if (!eligible) return;

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (isIosSafari()) setMode("ios");
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  useEffect(() => {
    if (!mode) return;
    const show = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    const hide = setTimeout(() => setVisible(false), SHOW_AFTER_MS + AUTO_HIDE_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [mode]);

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now() + DISMISS_FOR_MS));
    } catch {
      // Ignore storage errors.
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    setDeferred(null);
    if (choice?.outcome === "accepted") setVisible(false);
    else dismiss();
  };

  if (!visible || !mode || HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return null;

  return (
    <div
      role="dialog"
      aria-label={isBn ? "অ্যাপ ইনস্টল করুন" : "Install the AI Haat app"}
      className="md:hidden fixed inset-x-3 z-40 mx-auto max-w-sm animate-slide-up bottom-[calc(var(--store-nav-offset,0px)+0.5rem)]"
    >
      <div className="relative flex items-center gap-2.5 rounded-2xl border border-[#E8E8EE] bg-white py-2.5 pl-2.5 pr-3 shadow-[0_10px_28px_-10px_rgba(26,29,38,0.3)]">
        <button
          type="button"
          onClick={dismiss}
          aria-label={isBn ? "বন্ধ করুন" : "Dismiss"}
          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-[#9CA3AF] hover:text-[#4B5563] active:bg-gray-100"
        >
          <X className="h-3 w-3" />
        </button>
        <Image src="/icons/icon-192.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 pr-4">
          <p className="truncate text-[13px] font-extrabold leading-tight text-[#1A1D26]">
            {isBn ? "AI Haat অ্যাপ হিসেবে রাখুন" : "Get the AI Haat app"}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#6B7280]">
            {mode === "ios" ? (
              <>
                {isBn ? "নিচের" : "Tap"} <Share2 className="inline h-3 w-3 -mt-0.5 text-[#FC5C03]" />{" "}
                {isBn ? "শেয়ার চেপে “Add to Home Screen” দিন" : "Share, then “Add to Home Screen”"}
              </>
            ) : isBn ? (
              "হোম স্ক্রিন থেকে এক ট্যাপে অর্ডার ও ট্র্যাকিং"
            ) : (
              "One tap to shop and track orders"
            )}
          </p>
        </div>
        {mode === "android" && (
          <button
            type="button"
            onClick={install}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FE7113] to-[#FC5C03] px-5 text-[14px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(252,92,3,0.6)] active:scale-95"
          >
            <Download className="h-4 w-4" />
            {isBn ? "ইনস্টল" : "Install"}
          </button>
        )}
      </div>
    </div>
  );
}
