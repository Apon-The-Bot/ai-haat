"use client";

import React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  Package,
  Wallet,
  Gift,
  BookOpen,
  MessageCircle,
  ShoppingBag,
  UserRound,
  Globe,
  X,
} from "@/components/animated-icons/lucide";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useCurrency } from "@/context/CurrencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { supportWhatsAppUrl } from "@/lib/contact";

interface MoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const LINKS = [
  { href: "/order-tracking", label: "অর্ডার ট্র্যাক", labelEn: "Track order", icon: Package },
  { href: "/dashboard/wallet", label: "ওয়ালেট", labelEn: "Wallet", icon: Wallet },
  { href: "/gift-cards", label: "গিফট কার্ড", labelEn: "Gift cards", icon: Gift },
  { href: "/blog", label: "গাইড ও ব্লগ", labelEn: "Guides", icon: BookOpen },
];

function Tile({ children, onClick, href }: { children: React.ReactNode; onClick?: () => void; href?: string }) {
  const cls =
    "flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#E8E8EE] bg-white p-3 text-[12px] font-bold text-[#1A1D26] active:scale-[0.97] active:bg-[#FFF2E8]";
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{children}</button>;
}

export function MoreSheet({ isOpen, onClose }: MoreSheetProps) {
  const { user, openLoginModal } = useAuth();
  const { totalItems, setIsCartOpen } = useCart();
  const { currency, setCurrency } = useCurrency();
  const { language, setLanguage } = useLanguage();
  const isBn = language === "bn";

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div className="md:hidden fixed inset-0 z-[60] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={isBn ? "আরো" : "More"}>
      <button type="button" aria-label={isBn ? "বন্ধ করুন" : "Close"} onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="relative rounded-t-3xl bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E8E8EE]" />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[16px] font-extrabold text-[#1A1D26]">{isBn ? "সব মেনু ও শর্টকাট" : "Menu & shortcuts"}</h2>
          <button type="button" onClick={onClose} aria-label={isBn ? "বন্ধ করুন" : "Close"} className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-[#4B5563]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-2">
          <Tile onClick={() => { onClose(); setIsCartOpen(true); }}>
            <span className="relative">
              <ShoppingBag className="h-5 w-5 text-[#FC5C03]" />
              {totalItems > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FC5C03] px-1 text-[9px] text-white">{totalItems > 99 ? "99+" : totalItems}</span>
              )}
            </span>
            {isBn ? "কার্ট" : "Cart"}
          </Tile>
          <Tile href={user ? "/dashboard" : undefined} onClick={user ? undefined : () => { onClose(); openLoginModal(); }}>
            <UserRound className="h-5 w-5 text-[#FC5C03]" />
            {user ? (isBn ? "অ্যাকাউন্ট" : "Account") : isBn ? "লগইন" : "Login"}
          </Tile>
          <Tile href={supportWhatsAppUrl()}>
            <MessageCircle className="h-5 w-5 text-[#25D366]" />
            {isBn ? "সাপোর্ট" : "Support"}
          </Tile>
          {LINKS.map((l) => {
            const Icon = l.icon;
            return (
              <Tile key={l.href} href={l.href}>
                <Icon className="h-5 w-5 text-[#FC5C03]" />
                {isBn ? l.label : l.labelEn}
              </Tile>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8F9FB] p-2.5">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#4B5563]">
            <Globe className="h-4 w-4 text-[#FC5C03]" />
            {isBn ? "ভাষা ও মুদ্রা" : "Language & currency"}
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-full bg-white p-0.5 shadow-2xs">
              {(["bn", "en"] as const).map((lang) => (
                <button key={lang} type="button" onClick={() => setLanguage(lang)} className={`h-8 rounded-full px-3 text-[12px] font-bold ${language === lang ? "bg-[#1A1D26] text-white" : "text-[#4B5563]"}`}>
                  {lang === "bn" ? "বাংলা" : "EN"}
                </button>
              ))}
            </div>
            <div className="flex rounded-full bg-white p-0.5 shadow-2xs">
              {(["BDT", "USD"] as const).map((c) => (
                <button key={c} type="button" onClick={() => setCurrency(c)} className={`h-8 rounded-full px-3 text-[12px] font-bold ${currency === c ? "bg-[#1A1D26] text-white" : "text-[#4B5563]"}`}>
                  {c === "BDT" ? "৳" : "$"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
