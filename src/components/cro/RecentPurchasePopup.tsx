"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { X, ShieldCheck } from "@/components/animated-icons/lucide";
import { CartoonAvatar } from "@/components/ui/CartoonAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { useCurrency } from "@/context/CurrencyContext";

export interface PurchaseNotification {
  id: string;
  customerName: string;
  gender?: "male" | "female";
  city: string;
  area?: string;
  productName: string;
  slug: string;
  image: string;
  timeAgoEn: string;
  timeAgoBn: string;
  priceBDT: number;
}


const LOCAL_STORAGE_KEY = "aihaat_cro_popup_muted_until";
const DISPLAY_DURATION_MS = 6000; // Toast visible for 6 seconds
const MIN_INTERVAL_MS = 12000; // 12 seconds
const MAX_INTERVAL_MS = 25000; // 25 seconds
const MUTE_DURATION_ON_DISMISS_MS = 10 * 60 * 1000; // 10 minutes mute if dismissed manually

/** Phones have little screen to spare: start later and show less often. */
const isPhoneViewport = () =>
  typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;

export function RecentPurchasePopup() {
  const { language } = useLanguage();
  const { formatPrice } = useCurrency();
  const isBn = language === "bn";

  const [mounted, setMounted] = useState(false);
  const [currentNotification, setCurrentNotification] = useState<PurchaseNotification | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  const lastIndexRef = useRef<number>(-1);
  const poolRef = useRef<PurchaseNotification[]>([]);
  const hideTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nextTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Pick random next item not equal to the last one
  const getRandomNotification = useCallback((): PurchaseNotification => {
    const pool = poolRef.current;
    let nextIndex = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && nextIndex === lastIndexRef.current) {
      nextIndex = (nextIndex + 1) % pool.length;
    }
    lastIndexRef.current = nextIndex;
    return pool[nextIndex];
  }, []);

  const clearAllTimers = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
  };

  const scheduleNext = useCallback(() => {
    clearAllTimers();

    // Check local storage mute memory
    if (typeof window !== "undefined") {
      try {
        const mutedUntil = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (mutedUntil && Date.now() < parseInt(mutedUntil, 10)) {
          return; // Currently muted
        }
      } catch {
        // Ignore storage errors
      }
    }

    const phoneFactor = isPhoneViewport() ? 2 : 1;
    const randomDelay = Math.floor(
      (Math.random() * (MAX_INTERVAL_MS - MIN_INTERVAL_MS + 1) + MIN_INTERVAL_MS) * phoneFactor
    );

    nextTimerRef.current = setTimeout(() => {
      const item = getRandomNotification();
      setCurrentNotification(item);
      setIsVisible(true);

      // Auto hide after DISPLAY_DURATION_MS
      hideTimerRef.current = setTimeout(() => {
        setIsVisible(false);
        scheduleNext();
      }, DISPLAY_DURATION_MS);
    }, randomDelay);
  }, [getRandomNotification]);

  useEffect(() => {
    setMounted(true);

    // Load real, anonymised recent sales. If none exist the popup stays hidden (no fake sales).
    fetch("/api/social-proof/recent-orders")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.sales) return;
        poolRef.current = data.sales.map((sale: any, index: number) => ({
          id: `${sale.slug}-${index}`,
          customerName: sale.customerName,
          city: "",
          productName: sale.productName,
          slug: sale.slug,
          image: sale.image,
          timeAgoEn: `${sale.minutesAgo} mins ago`,
          timeAgoBn: `${sale.minutesAgo} মিনিট আগে`,
          priceBDT: sale.priceBDT,
        }));
      })
      .catch(() => {});

    // Initial warm-up delay before the first popup: 4-7s on desktop, 15-20s on phones
    // so it never competes with the first screen.
    const initialDelay = isPhoneViewport()
      ? Math.floor(Math.random() * 5000 + 15000)
      : Math.floor(Math.random() * 3000 + 4000);
    const initialTimer = setTimeout(() => {
      if (poolRef.current.length === 0) return;
      // Check mute
      try {
        const mutedUntil = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (!mutedUntil || Date.now() >= parseInt(mutedUntil, 10)) {
          const item = getRandomNotification();
          setCurrentNotification(item);
          setIsVisible(true);

          hideTimerRef.current = setTimeout(() => {
            setIsVisible(false);
            scheduleNext();
          }, DISPLAY_DURATION_MS);
        }
      } catch {
        // Fallback
      }
    }, initialDelay);

    return () => {
      clearTimeout(initialTimer);
      clearAllTimers();
    };
  }, [getRandomNotification, scheduleNext]);

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsVisible(false);
    clearAllTimers();

    // Mute for 10 minutes on explicit dismiss to avoid annoying the user
    try {
      localStorage.setItem(
        LOCAL_STORAGE_KEY,
        (Date.now() + MUTE_DURATION_ON_DISMISS_MS).toString()
      );
    } catch {
      // Ignore local storage error in private browsing
    }
  };

  if (!mounted || !currentNotification) return null;

  return (
    <div className="fixed bottom-[calc(var(--store-nav-offset,0px)+var(--sticky-cta-offset,0px)+0.75rem)] left-3 md:bottom-6 sm:left-6 z-40 pointer-events-none max-w-[calc(100vw-96px)] sm:max-w-[360px]">
      <AnimatePresence mode="wait">
        {isVisible && (
          <motion.div
            key={currentNotification.id + currentNotification.slug}
            initial={{ opacity: 0, y: 30, scale: 0.94, x: -10 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
            exit={{ opacity: 0, y: 20, scale: 0.95, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            className="pointer-events-auto group relative flex items-start gap-3 p-3.5 bg-white/95 backdrop-blur-md rounded-2xl border border-gray-100 shadow-[0_12px_36px_-6px_rgba(0,0,0,0.12),0_4px_12px_rgba(252,92,3,0.06)] hover:shadow-[0_16px_40px_-6px_rgba(252,92,3,0.15)] transition-shadow duration-300"
          >
            {/* Top Accent Line */}
            <div className="absolute top-0 left-4 right-4 h-[2px] bg-gradient-to-r from-transparent via-[#FC5C03] to-transparent opacity-80" />

            {/* Customer Cartoon Avatar with Live Online Dot */}
            <Link
              href={`/product/${currentNotification.slug}`}
              className="relative shrink-0 hover:scale-105 transition-transform"
              title={currentNotification.productName}
            >
              <CartoonAvatar
                name={currentNotification.customerName}
                gender={currentNotification.gender}
                size={48}
                rounded="2xl"
                showOnlineDot={true}
              />
            </Link>

            {/* Content Details */}
            <div className="flex-1 min-w-0 pr-6">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-gray-900 truncate">
                  {currentNotification.customerName}
                </span>
              </div>

              <Link
                href={`/product/${currentNotification.slug}`}
                className="block text-xs font-semibold text-gray-800 hover:text-[#FC5C03] transition-colors line-clamp-1 mt-0.5"
              >
                {isBn ? "সবেমাত্র কিনেছেন " : "Purchased "}
                <span className="text-[#1A1D26] font-bold">{currentNotification.productName}</span>
              </Link>

              {/* Badges: Time Ago & Verified Purchase */}
              <div className="flex items-center gap-2 mt-1.5 text-[10px] text-gray-500 font-medium">
                <span className="inline-flex items-center gap-1 text-[#059669] font-semibold bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200/60">
                  <ShieldCheck className="w-3 h-3 text-[#059669]" />
                  {isBn ? "ভেরিফাইড" : "Verified"}
                </span>

                <span className="text-gray-400">•</span>

                <span className="text-gray-500">
                  {isBn ? currentNotification.timeAgoBn : currentNotification.timeAgoEn}
                </span>

                <span className="text-gray-400">•</span>

                <span className="font-bold text-[#FC5C03]">
                  {formatPrice(currentNotification.priceBDT)}
                </span>
              </div>
            </div>

            {/* Close Button */}
            <button
              onClick={handleDismiss}
              aria-label="Dismiss notification"
              className="absolute top-1 right-1 flex h-8 w-8 items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
