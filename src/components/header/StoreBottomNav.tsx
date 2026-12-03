"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Tag, Heart, MoreHorizontal } from "@/components/animated-icons/lucide";
import { MoreSheet } from "@/components/header/MoreSheet";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useLanguage } from "@/context/LanguageContext";

/** Window event the Header listens for to open its mobile search sheet. */
export const OPEN_MOBILE_SEARCH_EVENT = "aihaat:open-mobile-search";

/**
 * Routes that bring their own bottom chrome (product buy bar, dashboard tabs)
 * or are focused flows where a tab bar would distract from completing the task.
 */
const HIDDEN_PREFIXES = ["/admin", "/staff"];

const tabClass = (active: boolean) =>
  `relative flex flex-1 flex-col items-center justify-center gap-1 min-h-[60px] rounded-2xl transition-colors duration-150 active:scale-[0.96] touch-action-manipulation ${
    active ? "text-[#FC5C03]" : "text-[#7A8190] active:text-[#1A1D26]"
  }`;

function ActivePill({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute bottom-0.5 h-[3px] w-5 rounded-full bg-[#FC5C03] transition-opacity duration-200 ${
        active ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}

export function StoreBottomNav() {
  const pathname = usePathname() || "/";
  const { user, openLoginModal } = useAuth();
  const { totalItems } = useCart();
  const { language } = useLanguage();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const isBn = language === "bn";

  // Full admins run the console, not the shop: no customer tab bar for them.
  if (user?.role === "ADMIN" || HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))) {
    return null;
  }

  const isHome = pathname === "/";
  const isDeals = pathname === "/deals" || pathname.startsWith("/deals/");
  const isWishlist = pathname === "/dashboard/wishlist";
  const isMore = moreOpen;

  return (
    <>
      <nav
        data-store-nav
        aria-label={isBn ? "মোবাইল নেভিগেশন" : "Mobile navigation"}
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#E8E8EE]/90 bg-white/90 backdrop-blur-xl shadow-up-md supports-[backdrop-filter]:bg-white/80"
        style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex max-w-md items-stretch justify-between gap-1 px-2 pt-1.5">
          <Link href="/" aria-label={isBn ? "হোম" : "Home"} className={tabClass(isHome)} aria-current={isHome ? "page" : undefined}>
            <Home className="h-7 w-7" />
            <ActivePill active={isHome} />
          </Link>

          <Link href="/deals" aria-label={isBn ? "অফার" : "Deals"} className={tabClass(isDeals)} aria-current={isDeals ? "page" : undefined}>
            <Tag className="h-7 w-7" />
            <ActivePill active={isDeals} />
          </Link>

          {/* Raised centre search action: the most-used action on a catalogue store. */}
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_MOBILE_SEARCH_EVENT))}
            className="relative flex flex-1 flex-col items-center justify-end gap-1 min-h-[60px] text-[#1A1D26] touch-action-manipulation group"
            aria-label={isBn ? "প্রোডাক্ট খুঁজুন" : "Search products"}
          >
            <span className="absolute -top-6 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-gradient-to-br from-[#FE7113] to-[#EC4001] text-white shadow-[0_8px_20px_-4px_rgba(252,92,3,0.55)] ring-4 ring-white transition-transform duration-150 group-active:scale-95">
              <Search className="h-7 w-7" />
            </span>
            <span className="sr-only">{isBn ? "খুঁজুন" : "Search"}</span>
          </button>

          {user ? (
            <Link href="/dashboard/wishlist" aria-label={isBn ? "উইশলিস্ট" : "Wishlist"} className={tabClass(isWishlist)} aria-current={isWishlist ? "page" : undefined}>
              <Heart className="h-7 w-7" />
              <ActivePill active={isWishlist} />
            </Link>
          ) : (
            <button type="button" aria-label={isBn ? "উইশলিস্ট" : "Wishlist"} onClick={() => openLoginModal()} className={tabClass(false)}>
              <Heart className="h-7 w-7" />
              </button>
          )}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label={isBn ? "আরো" : "More"}
            className={tabClass(isMore)}
            aria-haspopup="dialog"
            aria-expanded={isMore}
          >
            <span className="relative">
              <MoreHorizontal className="h-7 w-7" />
              {totalItems > 0 && (
                <span
                  aria-label={isBn ? `কার্টে ${totalItems}টি আইটেম` : `${totalItems} items in cart`}
                  className="absolute -right-2 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#FC5C03] px-1 text-[10px] font-bold leading-none text-white"
                >
                  {totalItems > 99 ? "99+" : totalItems}
                </span>
              )}
            </span>
            </button>
        </div>
      </nav>
      <MoreSheet isOpen={moreOpen} onClose={() => setMoreOpen(false)} />
    </>
  );
}
