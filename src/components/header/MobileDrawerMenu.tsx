"use client";

import React from "react";
import Link from "next/link";
import {
  ChevronRight, Gift, KeyRound, LayoutDashboard, LifeBuoy, LogIn, LogOut,
  RotateCcw, Settings, ShieldCheck, ShoppingBag, UserPlus, Wallet, X,
} from "@/components/animated-icons/lucide";
import { Logo } from "@/components/Logo";
import { UserAvatar } from "@/components/admin/UserAvatar";
import { UserVerificationBadge } from "@/components/UserVerificationBadge";

interface NavLinkItem {
  name: string;
  href: string;
  highlight?: boolean;
}

interface MobileDrawerUser {
  name?: string | null;
  email?: string | null;
  avatar?: string | null;
  role?: string | null;
  walletBalanceBDT?: number;
  isProfileVerified?: boolean;
}

interface MobileDrawerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  pathname: string | null;
  navLinks: NavLinkItem[];
  user: MobileDrawerUser | null;
  currency: "BDT" | "USD";
  setCurrency: (currency: "BDT" | "USD") => void;
  language: "en" | "bn";
  setLanguage: (lang: "en" | "bn") => void;
  formatPrice: (amountBDT: number) => string;
  openLoginModal: () => void;
  openRegisterModal: () => void;
  logout: () => void;
}

export function MobileDrawerMenu({
  isOpen, onClose, pathname, navLinks, user, currency, setCurrency,
  language, setLanguage, formatPrice, openLoginModal, openRegisterModal, logout,
}: MobileDrawerMenuProps) {
  if (!isOpen) return null;
  const isBn = language === "bn";
  const isAdmin = user?.role === "ADMIN";
  const customerShortcuts = [
    { label: isBn ? "আমার অর্ডার" : "My Orders", href: "/dashboard/orders", icon: ShoppingBag },
    { label: isBn ? "ডিজিটাল ভল্ট" : "Digital Vault", href: "/dashboard/keys", icon: KeyRound },
    { label: isBn ? "ওয়ালেট" : "Wallet", href: "/dashboard/wallet", icon: Wallet },
    { label: isBn ? "ওয়ারেন্টি" : "Warranty", href: "/dashboard/replacements", icon: RotateCcw },
    { label: isBn ? "সাপোর্ট" : "Support", href: "/dashboard/support", icon: LifeBuoy },
    { label: isBn ? "সেটিংস" : "Settings", href: "/dashboard/settings", icon: Settings },
  ];
  const adminShortcuts = [
    { label: "Orders", href: "/admin/orders" },
    { label: "Products", href: "/admin/products" },
    { label: "Settings", href: "/admin/settings" },
  ];

  return (
    <div
      className="md:hidden fixed inset-0 z-50 flex animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={isBn ? "মোবাইল নেভিগেশন মেনু" : "Mobile Navigation Menu"}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} aria-hidden="true" />
      <div className="relative w-[88%] max-w-sm bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-left duration-200">
        <div className="px-4 py-3 border-b border-[#E8E8EE] flex items-center justify-between gap-2 shrink-0 bg-white">
          <Logo size="sm" showSubtitle={false} className="[&>div:last-child>div]:text-xl" />
          <div className="flex items-center gap-1.5">
            <div className="flex items-center bg-gray-100 p-0.5 rounded-lg border border-gray-200">
              {(["en", "bn"] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md min-h-[34px] transition-colors cursor-pointer ${
                    language === lang ? "bg-white text-[#FC5C03] shadow-2xs" : "text-gray-600"
                  }`}
                >
                  {lang === "en" ? "EN" : "বাং"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-500 hover:text-[#1A1D26] rounded-full hover:bg-gray-100 cursor-pointer"
              aria-label={isBn ? "মেনু বন্ধ করুন" : "Close menu"}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 overscroll-contain">
          {user ? (
            <div className="space-y-2.5">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5">
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={user.name} email={user.email} image={user.avatar} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 max-w-full">
                      <p className="text-sm font-extrabold text-[#1A1D26] truncate">{user.name || "Member"}</p>
                      <UserVerificationBadge isVerified={Boolean(user.isProfileVerified)} isCurrentUser={true} size="sm" />
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">{user.email || ""}</p>
                  </div>
                </div>
                <Link
                  href="/dashboard/wallet"
                  onClick={onClose}
                  className="flex items-center justify-between px-3 py-2 min-h-[44px] bg-[#1A1D26] text-white rounded-xl hover:bg-black transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#FC5C03]" />
                    <span className="text-xs font-semibold text-slate-300">{isBn ? "ওয়ালেট:" : "Wallet:"}</span>
                    <span className="text-sm font-black text-white">{formatPrice(user.walletBalanceBDT || 0)}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-[#FC5C03] text-[11px] font-bold text-white">
                    {isBn ? "+ রিচার্জ" : "+ Top Up"}
                  </span>
                </Link>
              </div>

              {isAdmin && (
                <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-3 text-white shadow-sm border border-slate-700 space-y-2">
                  <Link
                    href="/admin"
                    prefetch={false}
                    onClick={onClose}
                    className="flex items-center justify-between gap-2 min-h-[44px] rounded-xl px-1.5 py-1 hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#FC5C03]/20 border border-[#FC5C03]/40 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5 text-[#FC5C03]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black text-white leading-tight truncate">
                          {isBn ? "অ্যাডমিন কন্ট্রোল প্যানেল" : "Admin Control Panel"}
                        </p>
                        <p className="text-[11px] text-slate-300 truncate">Orders, Products, Alerts & Settings</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#FC5C03] shrink-0" />
                  </Link>
                  <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-white/10">
                    {adminShortcuts.map((shortcut) => (
                      <Link
                        key={shortcut.href}
                        href={shortcut.href}
                        prefetch={false}
                        onClick={onClose}
                        className="min-h-[38px] flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-100 transition-colors"
                      >
                        {shortcut.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[#FC5C03]/25 bg-[#FFF9F5] p-2.5 space-y-2">
                <Link
                  href="/dashboard"
                  onClick={onClose}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 min-h-[48px] rounded-xl transition-colors ${
                    pathname === "/dashboard"
                      ? "bg-[#FC5C03] text-white shadow-xs"
                      : "bg-white text-[#1A1D26] border border-[#FC5C03]/20 hover:bg-[#FFF2E8]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LayoutDashboard className={`w-5 h-5 shrink-0 ${pathname === "/dashboard" ? "text-white" : "text-[#FC5C03]"}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase tracking-wide truncate">
                        {isBn ? "কাস্টমার ড্যাশবোর্ড" : "Customer Dashboard"}
                      </p>
                      <p className={`text-[11px] truncate ${pathname === "/dashboard" ? "text-orange-100" : "text-slate-500"}`}>
                        {isBn ? "সব অর্ডার, কী ও ওয়ালেট দেখুন" : "Orders, keys, wallet & claims"}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
                <div className="grid grid-cols-2 gap-1.5">
                  {customerShortcuts.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || Boolean(pathname?.startsWith(`${item.href}/`));
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-colors ${
                          active ? "bg-[#FFF2E8] border-[#FC5C03]/40 text-[#FC5C03]" : "bg-white border-slate-200/80 text-slate-700 hover:border-[#FC5C03]/30 hover:text-[#FC5C03]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0 text-[#FC5C03]" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#FFF9F5] to-white border border-orange-200/80 space-y-2.5">
              <div>
                <p className="text-xs font-black text-[#1A1D26] uppercase tracking-wider">
                  {isBn ? "কাস্টমার ও এডমিন প্যানেল" : "Customer & Account Portal"}
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {isBn ? "অর্ডার, ডিজিটাল কী ও ওয়ালেট দেখতে লগইন করুন।" : "Sign in to access your Customer Dashboard, Keys & Orders."}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { onClose(); openLoginModal(); }} className="min-h-[44px] px-3 bg-gradient-to-r from-[#FE7113] to-[#FC5C03] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs cursor-pointer">
                  <LogIn className="w-4 h-4" /><span>{isBn ? "লগইন" : "Login"}</span>
                </button>
                <button type="button" onClick={() => { onClose(); openRegisterModal(); }} className="min-h-[44px] px-3 bg-white text-[#1A1D26] border border-slate-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer">
                  <UserPlus className="w-4 h-4 text-[#FC5C03]" /><span>{isBn ? "রেজিস্টার" : "Register"}</span>
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {isBn ? "স্টোরফ্রন্ট মেনু" : "Storefront Menu"}
            </p>
            {navLinks.map((link) => {
              const isActive = link.href === "/" ? pathname === "/" : pathname === link.href || Boolean(pathname?.startsWith(`${link.href}/`));
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={onClose}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-between transition-colors ${
                    isActive ? "bg-[#FFF2E8] text-[#FC5C03]" : "text-[#1A1D26] hover:bg-[#FFF2E8] hover:text-[#FC5C03]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">{link.highlight && <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />}<span className="truncate">{link.name}</span></span>
                  <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-gray-200 space-y-2.5 bg-gray-50 shrink-0" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))" }}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600">{isBn ? "কারেন্সি" : "Currency"}</span>
            <div className="flex items-center bg-gray-200/80 p-0.5 rounded-full">
              {(["BDT", "USD"] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrency(curr)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-full min-h-[36px] cursor-pointer ${currency === curr ? "bg-white text-[#FC5C03] shadow-xs" : "text-gray-600"}`}
                >
                  {curr === "BDT" ? "BDT ৳" : "USD $"}
                </button>
              ))}
            </div>
          </div>
          {user && (
            <button type="button" onClick={() => { logout(); onClose(); }} className="w-full min-h-[44px] px-3 rounded-xl border border-red-200 bg-red-50/70 hover:bg-red-100 text-xs font-bold text-red-600 flex items-center justify-center gap-2 transition-colors cursor-pointer">
              <LogOut className="w-4 h-4" /><span>{isBn ? "লগআউট" : "Sign Out"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
