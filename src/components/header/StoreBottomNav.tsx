"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Store, Search, ShoppingBag, UserRound } from "@/components/animated-icons/lucide";
import { UserAvatar } from "@/components/admin/UserAvatar";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

/** Window event the Header listens for to open its mobile search sheet. */
export const OPEN_MOBILE_SEARCH_EVENT = "aihaat:open-mobile-search";

/**
 * Routes that bring their own bottom chrome (product buy bar, dashboard tabs)
 * or are focused flows where a tab bar would distract from completing the task.
 */
const HIDDEN_PREFIXES = [
  "/product/",
  "/admin",
  "/staff",
  "/checkout",
  "/cart",
  "/payment",
  "/order-success",
  "/login",
  "/auth",
  "/renew",
];

const tabClass = (active: boolean) =>
  `relative flex flex-1 flex-col items-center justify-center gap-1 min-h-[52px] rounded-2xl transition-colors duration-150 active:scale-[0.96] touch-action-manipulation ${
    active ? "text-[#FC5C03]" : "text-[#7A8190] active:text-[#1A1D26]"
  }`;

function TabLabel({ children, active }: { children: React.ReactNode; active: boolean }) {
  return (
    <span className={`text-[11px] leading-none ${active ? "font-extrabold" : "font-semibold"}`}>
      {children}
    </span>
  );
}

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
  const { totalItems, setIsCartOpen } = useCart();
  const { user, openLoginModal } = useAuth();
  const { language } = useLanguage();
  const isBn = language === "bn";

  if (HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix))) {
    return null;
  }

  const isHome = pathname === "/";
  const isShop = pathname === "/shop" || pathname.startsWith("/shop/");
  const isAccount = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const cartCount = totalItems > 99 ? "99+" : String(totalItems);

  return (
    <nav
      data-store-nav
      aria-label={isBn ? "মোবাইল নেভিগেশন" : "Mobile navigation"}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#E8E8EE]/90 bg-white/90 backdrop-blur-xl shadow-up-md supports-[backdrop-filter]:bg-white/80"
      style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="mx-auto flex max-w-md items-stretch justify-between gap-1 px-2 pt-1.5">
        <Link href="/" className={tabClass(isHome)} aria-current={isHome ? "page" : undefined}>
          <Home className="h-[22px] w-[22px]" />
          <TabLabel active={isHome}>{isBn ? "হোম" : "Home"}</TabLabel>
          <ActivePill active={isHome} />
        </Link>

        <Link href="/shop" className={tabClass(isShop)} aria-current={isShop ? "page" : undefined}>
          <Store className="h-[22px] w-[22px]" />
          <TabLabel active={isShop}>{isBn ? "শপ" : "Shop"}</TabLabel>
          <ActivePill active={isShop} />
        </Link>

        {/* Raised centre search action: the most-used action on a catalogue store. */}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_MOBILE_SEARCH_EVENT))}
          className="relative flex flex-1 flex-col items-center justify-end gap-1 min-h-[52px] text-[#1A1D26] touch-action-manipulation group"
          aria-label={isBn ? "প্রোডাক্ট খুঁজুন" : "Search products"}
        >
          <span className="absolute -top-5 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-gradient-to-br from-[#FE7113] to-[#EC4001] text-white shadow-[0_8px_20px_-4px_rgba(252,92,3,0.55)] ring-4 ring-white transition-transform duration-150 group-active:scale-95">
            <Search className="h-[22px] w-[22px]" />
          </span>
          <span className="text-[11px] font-semibold leading-none text-[#7A8190]">
            {isBn ? "খুঁজুন" : "Search"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className={tabClass(false)}
          aria-label={isBn ? `কার্ট, ${totalItems}টি আইটেম` : `Cart, ${totalItems} items`}
        >
          <span className="relative">
            <ShoppingBag className="h-[22px] w-[22px]" />
            {totalItems > 0 && (
              <span className="absolute -right-2.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#FC5C03] px-1 text-[10px] font-bold leading-none text-white">
                {cartCount}
              </span>
            )}
          </span>
          <TabLabel active={false}>{isBn ? "কার্ট" : "Cart"}</TabLabel>
        </button>

        {user ? (
          <Link href="/dashboard" className={tabClass(isAccount)} aria-current={isAccount ? "page" : undefined}>
            <span className={`rounded-full ${isAccount ? "ring-2 ring-[#FC5C03] ring-offset-1" : ""}`}>
              <UserAvatar name={user.name} email={user.email} image={user.avatar} size="xs" />
            </span>
            <TabLabel active={isAccount}>{isBn ? "অ্যাকাউন্ট" : "Account"}</TabLabel>
            <ActivePill active={isAccount} />
          </Link>
        ) : (
          <button type="button" onClick={() => openLoginModal()} className={tabClass(false)}>
            <UserRound className="h-[22px] w-[22px]" />
            <TabLabel active={false}>{isBn ? "লগইন" : "Login"}</TabLabel>
          </button>
        )}
      </div>
    </nav>
  );
}
