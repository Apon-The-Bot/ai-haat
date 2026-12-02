"use client";

import React from "react";
import Link from "next/link";
import {
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  ShieldCheck,
  ShoppingBag,
  Wallet,
  X,
} from "@/components/animated-icons/lucide";
import { UserAvatar } from "@/components/admin/UserAvatar";
import { UserVerificationBadge } from "@/components/UserVerificationBadge";

export interface NavEntry {
  name: string;
  nameBn: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPaths?: string[];
}

interface DashboardMobileUser {
  name?: string | null;
  email?: string | null;
  avatar?: string | null;
  walletBalanceBDT?: number;
  isProfileVerified?: boolean;
}

interface Props {
  pathname: string | null;
  user: DashboardMobileUser;
  isAdmin: boolean;
  isBn: boolean;
  language: "en" | "bn";
  setLanguage: (lang: "en" | "bn") => void;
  formatPrice: (amountBDT: number) => string;
  bottomTabs: NavEntry[];
  allItems: NavEntry[];
  isMoreOpen: boolean;
  setIsMoreOpen: (open: boolean) => void;
  logout: () => void;
}

export function DashboardMobileChrome({
  pathname, user, isAdmin, isBn, language, setLanguage, formatPrice,
  bottomTabs, allItems, isMoreOpen, setIsMoreOpen, logout,
}: Props) {
  const activeItem =
    allItems.find((it) => it.href === pathname) ||
    allItems.find((it) => it.href !== "/dashboard" && pathname?.startsWith(`${it.href}/`)) ||
    allItems[0];

  const isTabActive = (tab: NavEntry) => {
    if (!pathname) return false;
    if (tab.href === "#more") {
      return !bottomTabs.some(
        (t) =>
          t.href !== "#more" &&
          (t.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === t.href || pathname.startsWith(`${t.href}/`))
      );
    }
    if (tab.href === "/dashboard") return pathname === "/dashboard";
    if (pathname === tab.href || pathname.startsWith(`${tab.href}/`)) return true;
    return tab.matchPaths?.some((p) => pathname.startsWith(p)) || false;
  };

  return (
    <>
      {/* Mobile Sticky Quick Portal Bar (< lg) */}
      <div className="lg:hidden mb-4 bg-white rounded-2xl border border-[#E8E8EE] px-3 py-2.5 shadow-2xs flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <UserAvatar name={user.name} email={user.email} image={user.avatar} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <p className="text-xs font-black text-[#1A1D26] truncate">
                {activeItem ? (isBn ? activeItem.nameBn : activeItem.name) : isBn ? "কাস্টমার প্যানেল" : "Customer Panel"}
              </p>
              <UserVerificationBadge isVerified={Boolean(user.isProfileVerified)} isCurrentUser={true} size="sm" />
            </div>
            <Link href="/dashboard/wallet" className="text-[11px] font-bold text-[#FC5C03] hover:underline inline-flex items-center gap-1">
              <span>{isBn ? "ওয়ালেট:" : "Wallet:"}</span>
              <span>{formatPrice(user.walletBalanceBDT || 0)}</span>
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <Link
              href="/admin"
              prefetch={false}
              className="min-h-[44px] px-2.5 rounded-xl bg-slate-900 hover:bg-black text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#FC5C03]" />
              <span>Admin</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsMoreOpen(true)}
            className="min-h-[44px] px-3 rounded-xl bg-[#FFF2E8] hover:bg-[#FFE6D3] text-[#FC5C03] border border-[#FC5C03]/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            aria-label={isBn ? "সব মেনু খুলুন" : "Open all customer menus"}
          >
            <Menu className="w-4 h-4" />
            <span>{isBn ? "মেনু" : "Menu"}</span>
          </button>
        </div>
      </div>

      {/* Mobile Bottom Navigation (< lg) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E8E8EE] shadow-up-md"
        style={{ paddingBottom: "max(4px, env(safe-area-inset-bottom, 0px))" }}
        aria-label={isBn ? "প্রধান নেভিগেশন" : "Customer mobile navigation"}
      >
        <div className="flex items-center justify-around px-1 pt-1">
          {bottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isTabActive(tab);
            const isMore = tab.href === "#more";
            const label = isBn ? tab.nameBn : tab.name;

            if (isMore) {
              return (
                <button
                  key={tab.href}
                  type="button"
                  onClick={() => setIsMoreOpen(true)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-2 min-w-[56px] rounded-xl transition-colors cursor-pointer ${
                    active ? "text-[#FC5C03]" : "text-gray-500 active:text-gray-700"
                  }`}
                  aria-label={label}
                >
                  <MoreHorizontal className="w-5 h-5" />
                  <span className="text-[10px] font-bold leading-none">{label}</span>
                </button>
              );
            }

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-2 min-w-[56px] rounded-xl transition-colors ${
                  active ? "text-[#FC5C03]" : "text-gray-500 active:text-gray-700"
                }`}
                aria-label={label}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-bold leading-none">{label}</span>
                {active && <span className="w-1 h-1 rounded-full bg-[#FC5C03] mt-0.5" />}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Scrollable All-Features Bottom Sheet (< lg) */}
      {isMoreOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 sheet-backdrop animate-fade-in" onClick={() => setIsMoreOpen(false)} />
          <div
            className="absolute bottom-0 left-0 right-0 max-h-[85dvh] flex flex-col overflow-hidden bg-white rounded-t-3xl shadow-2xl"
            style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))" }}
            role="dialog"
            aria-modal="true"
            aria-label={isBn ? "কাস্টমার প্যানেল মেনু" : "Customer Panel Menu"}
          >
            <div className="flex justify-center pt-2.5 pb-1 shrink-0"><div className="w-10 h-1 bg-gray-300 rounded-full" /></div>
            <div className="flex items-center justify-between px-4 pb-3 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <LayoutDashboard className="w-5 h-5 text-[#FC5C03] shrink-0" />
                <h3 className="text-base font-black text-[#1A1D26] truncate">{isBn ? "কাস্টমার প্যানেল মেনু" : "Customer Panel Menu"}</h3>
              </div>
              <button type="button" onClick={() => setIsMoreOpen(false)} className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-gray-500 hover:text-gray-800 hover:bg-gray-100 cursor-pointer" aria-label="Close menu"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 overscroll-contain">
              <div className="p-3 bg-[#1A1D26] rounded-2xl text-white flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{isBn ? "ওয়ালেট ব্যালেন্স" : "Wallet Balance"}</p>
                  <p className="text-lg font-black text-white">{formatPrice(user.walletBalanceBDT || 0)}</p>
                </div>
                <Link href="/dashboard/wallet" onClick={() => setIsMoreOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold flex items-center gap-1.5 shrink-0">
                  <Wallet className="w-4 h-4" /><span>{isBn ? "টপ আপ" : "+ Top Up"}</span>
                </Link>
              </div>
              {isAdmin && (
                <Link href="/admin" prefetch={false} onClick={() => setIsMoreOpen(false)} className="flex items-center justify-between px-3.5 py-3 min-h-[48px] rounded-2xl text-sm font-bold bg-slate-900 text-white border border-slate-700">
                  <span className="flex items-center gap-2.5"><ShieldCheck className="w-5 h-5 text-[#FC5C03]" /><span>{isBn ? "এডমিন কন্ট্রোল প্যানেল" : "Admin Control Panel"}</span></span>
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-white/10 text-orange-300">Open</span>
                </Link>
              )}
              <div className="grid grid-cols-2 gap-1.5">
                {allItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || (item.href !== "/dashboard" && Boolean(pathname?.startsWith(`${item.href}/`)));
                  return (
                    <Link key={item.href} href={item.href} onClick={() => setIsMoreOpen(false)} className={`flex items-center gap-2.5 px-3 py-2.5 min-h-[46px] rounded-xl text-xs font-bold border transition-colors ${active ? "bg-[#FFF2E8] border-[#FC5C03]/40 text-[#FC5C03]" : "bg-slate-50/70 border-slate-200/80 text-slate-700 hover:border-[#FC5C03]/30"}`}>
                      <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#FC5C03]" : "text-slate-500"}`} />
                      <span className="truncate">{isBn ? item.nameBn : item.name}</span>
                    </Link>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <div className="flex items-center justify-between px-2 py-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-gray-600"><Globe className="w-4 h-4 text-[#FC5C03]" /><span>{isBn ? "ভাষা" : "Language"}</span></div>
                  <div className="flex items-center bg-gray-100 p-0.5 rounded-lg">
                    {(["en", "bn"] as const).map((lang) => (
                      <button key={lang} type="button" onClick={() => setLanguage(lang)} className={`px-3 py-1.5 min-h-[36px] text-xs font-bold rounded-md cursor-pointer ${language === lang ? "bg-white text-[#FC5C03] shadow-2xs" : "text-gray-500"}`}>
                        {lang === "en" ? "EN" : "বাং"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/shop" onClick={() => setIsMoreOpen(false)} className="min-h-[44px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-2">
                    <ShoppingBag className="w-4 h-4" /><span>{isBn ? "শপ দেখুন" : "Back to Store"}</span>
                  </Link>
                  <button type="button" onClick={() => { setIsMoreOpen(false); logout(); }} className="min-h-[44px] px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                    <LogOut className="w-4 h-4" /><span>{isBn ? "লগআউট" : "Sign Out"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
