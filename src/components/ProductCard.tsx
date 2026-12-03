"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Zap, ShoppingCart, Bell, Heart, Lock, Flame } from "@/components/animated-icons/lucide";
import { Product, Variation } from "@/types";
import { useCurrency } from "@/context/CurrencyContext";
import { useLanguage } from "@/context/LanguageContext";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useQuickCheckout } from "@/context/QuickCheckoutContext";
import { SafeImage } from "@/components/SafeImage";
import { tapHaptic } from "@/utils/haptics";
import {
  getAccessLabel,
  getPrimaryCategoryLabel,
  getVariationLabels,
  resolveCardPricing,
  splitProductTitle,
} from "@/components/product/cardFormatting";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { formatPrice } = useCurrency();
  const { language } = useLanguage();
  const isBn = language === "bn";
  const { addToCart } = useCart();
  const { user, openLoginModal } = useAuth();
  const { openQuickCheckout } = useQuickCheckout();

  const [selectedVariation, setSelectedVariation] = useState<Variation>(
    product.variations?.[0] || {
      id: "default",
      name: "Standard",
      priceBDT: product.minPriceBDT || 0,
      inStock: true,
    }
  );
  // Live price/stock updates replace product.variations; keep the chosen variation but take its fresh values.
  useEffect(() => {
    const variations = product.variations;
    if (!variations?.[0]) return;
    setSelectedVariation((prev) => variations.find((v) => v.id === prev.id) || variations[0]);
  }, [product.variations]);
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);

  const isOutOfStock = product.inStock === false || selectedVariation?.inStock === false;
  const isLowStock = !isOutOfStock && product.badge === "Limited Stock";
  const { currentPrice, origPrice, discountPercent } = resolveCardPricing(product, selectedVariation);
  const hasMultiplePrices = product.minPriceBDT !== product.maxPriceBDT && !selectedVariation?.priceBDT;
  const productHref = isOutOfStock ? `/product/${product.slug}#stock-alert` : `/product/${product.slug}`;
  const { title, subtitle } = splitProductTitle(product.name, product.shortDesc);
  const accessLabel = getAccessLabel(product, selectedVariation, language);
  const visibleVariations = product.variations?.slice(0, 3) || [];
  const variationLabels = getVariationLabels(visibleVariations, language);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    tapHaptic();
    addToCart(product, selectedVariation, 1);
  };

  const handleBuyNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    tapHaptic();
    openQuickCheckout(product, selectedVariation);
  };

  const handleSelectVariation = (e: React.MouseEvent, v: Variation) => {
    e.preventDefault();
    e.stopPropagation();
    tapHaptic(6);
    setSelectedVariation(v);
  };

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      openLoginModal(`/product/${product.slug}`);
      return;
    }
    if (wishlistBusy) return;
    setWishlistBusy(true);
    try {
      const response = await fetch(
        `/api/wishlist${wishlisted ? `?productId=${encodeURIComponent(product.id)}` : ""}`,
        {
          method: wishlisted ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: wishlisted ? undefined : JSON.stringify({ productId: product.id }),
        }
      );
      if (response.ok) setWishlisted(!wishlisted);
    } finally {
      setWishlistBusy(false);
    }
  };

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[22px] border border-[#E6E8EE] bg-white shadow-[0_6px_22px_rgba(15,23,42,0.06)] transition-all duration-200 hover:border-[#FC5C03]/55 hover:shadow-[0_14px_30px_rgba(252,92,3,0.12)]">
      <Link href={productHref} aria-label={product.name} className="absolute inset-0 z-0 rounded-[22px]" />

      <div className="pointer-events-none relative aspect-square w-full shrink-0 overflow-hidden rounded-b-[18px] bg-[#F3F5F9]">
        <SafeImage
          src={product.image}
          alt={product.name}
          aspectRatio="1/1"
          objectFit="cover"
          className={`transition-transform duration-300 group-hover:scale-105 ${
            isOutOfStock ? "opacity-75 grayscale-[25%]" : ""
          }`}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
        />

        <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/35 via-black/10 to-transparent" />

        <div className="absolute left-0 top-2.5 z-10">
          {isOutOfStock ? (
            <span className="inline-flex items-center gap-1 rounded-r-full bg-red-600/90 pl-2.5 pr-3 py-1 text-[10px] font-bold text-white shadow-xs backdrop-blur-md">
              {isBn ? "স্টক আউট" : "Out of Stock"}
            </span>
          ) : isLowStock ? (
            <span className="inline-flex items-center gap-1 rounded-r-full bg-amber-600/90 pl-2.5 pr-3 py-1 text-[10px] font-bold text-white shadow-xs backdrop-blur-md">
              {isBn ? "সীমিত স্টক" : "Limited Stock"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-r-full bg-[#F05123] pl-2.5 pr-3 py-1 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide text-white shadow-[0_4px_12px_rgba(240,81,35,0.38)]">
              <Flame className="h-3 w-3 shrink-0 fill-white text-white" />
              <span className="max-w-[92px] truncate">{getPrimaryCategoryLabel(product)}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleWishlist}
          disabled={wishlistBusy}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="pointer-events-auto absolute right-2 top-2 z-20 flex h-8 w-8 after:absolute after:-inset-1.5 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#141824] shadow-xs backdrop-blur-md transition-all hover:bg-white hover:text-[#F05123] disabled:opacity-60"
        >
          <Heart className={`h-4 w-4 ${wishlisted ? "fill-[#F05123] text-[#F05123]" : ""}`} />
        </button>

        <div className="absolute bottom-2 left-2 z-10 max-w-[62%]">
          <span className="inline-flex items-center gap-1 truncate rounded-full border border-white/80 bg-white/75 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-[11px] font-semibold text-[#141824] shadow-xs backdrop-blur-md">
            <Lock className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
            <span className="truncate">{accessLabel}</span>
          </span>
        </div>

        <span className="absolute bottom-2 right-2.5 z-10 text-[9px] sm:text-[10px] font-bold tracking-tight text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
          AI Haat
        </span>
      </div>

      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <div className="pointer-events-none">
          <h3 className="line-clamp-1 text-[13.5px] sm:text-[15px] font-extrabold leading-snug text-[#141824] transition-colors group-hover:text-[#F05123]">
            {title}
          </h3>
          <p className="mt-0.5 line-clamp-1 min-h-[16px] sm:min-h-[18px] text-[11px] sm:text-[12px] font-medium leading-snug text-[#6B7280]">
            {subtitle}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-[16px] sm:text-[19px] font-extrabold leading-none tracking-tight text-[#F05123]">
              {hasMultiplePrices ? `${formatPrice(product.minPriceBDT)} ${isBn ? "থেকে" : "from"}` : formatPrice(currentPrice)}
            </span>
            {origPrice > currentPrice && (
              <span className="text-[11px] sm:text-[12.5px] font-medium leading-none text-[#8C93A3] line-through">
                {formatPrice(origPrice)}
              </span>
            )}
            {discountPercent > 0 && !isOutOfStock && (
              <span className="inline-flex items-center rounded-full bg-[#D9F8E6] px-2 py-0.5 text-[10px] sm:text-[11px] font-bold leading-none text-[#15803D]">
                -{discountPercent}%
              </span>
            )}
          </div>
        </div>

        {visibleVariations.length > 0 && (
          <div className="relative z-10 mt-2.5 flex items-center gap-1 sm:gap-1.5">
            <div className="flex min-w-0 flex-1 items-center rounded-full bg-[#ECEEF2] p-[2.5px] sm:p-[3px]">
              {visibleVariations.map((v, idx) => {
                const isSelected = selectedVariation.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={(e) => handleSelectVariation(e, v)}
                    className={`${idx === 2 ? "hidden sm:block" : ""} min-w-0 flex-1 truncate rounded-full px-1 sm:px-2 py-1.5 sm:py-1 text-[10.5px] sm:text-[11px] leading-tight transition-all cursor-pointer ${
                      isSelected
                        ? "border border-[#F05123] bg-white font-bold text-[#F05123] shadow-[0_0_0_2px_rgba(59,130,246,0.18)]"
                        : "border border-transparent font-semibold text-[#5B6475] hover:text-[#141824]"
                    }`}
                    title={v.name}
                    aria-label={`Select ${v.name}`}
                  >
                    {(() => {
                      // "1M·Private" → duration on top, qualifier beneath, so neither gets truncated.
                      const [base, qualifier] = variationLabels[idx].split("·");
                      return qualifier ? (
                        <span className="flex flex-col items-center leading-[1.05]">
                          <span className="truncate max-w-full">{base}</span>
                          <span className="truncate max-w-full text-[9px] sm:text-[9.5px] font-semibold opacity-80">{qualifier}</span>
                        </span>
                      ) : (
                        variationLabels[idx]
                      );
                    })()}
                  </button>
                );
              })}
            </div>
            {/* Phones show 2 chips (narrow shelf cards), sm+ shows 3 — the "+N" pill follows suit. */}
            {product.variations.length > 2 && (
              <Link
                href={productHref}
                className="sm:hidden shrink-0 rounded-full bg-[#ECEEF2] px-2 py-2 text-[10.5px] font-bold leading-none text-[#4B5563]"
                aria-label={`${product.variations.length - 2} more options`}
              >
                +{product.variations.length - 2}
              </Link>
            )}
            {product.variations.length > 3 && (
              <Link
                href={productHref}
                className="hidden sm:block shrink-0 rounded-full bg-[#ECEEF2] px-2 py-2 sm:px-2.5 sm:py-1.5 text-[10.5px] sm:text-[11px] font-bold leading-none text-[#4B5563] transition-colors hover:bg-[#E2E6ED] hover:text-[#141824]"
                aria-label={`${product.variations.length - 3} more options`}
              >
                +{product.variations.length - 3}
              </Link>
            )}
          </div>
        )}

        <div className="relative z-10 mt-auto pt-2.5">
          {isOutOfStock ? (
            <Link
              href={productHref}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-3 text-[11px] sm:text-xs font-black text-[#EA580C] shadow-2xs transition-all hover:border-[#F05123]/50 hover:text-[#F05123]"
              title="স্টক আসলে জানান"
            >
              <Bell className="h-3.5 w-3.5 text-[#EA580C]" />
              <span>{isBn ? "স্টক আসলে জানান" : "Notify Me"}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddToCart}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE0E8] bg-[#ECEEF2] text-[#141824] transition-all active:scale-95 hover:border-[#F05123]/40 hover:bg-[#FFF2E8] hover:text-[#F05123] cursor-pointer"
                title="Add to Cart"
                aria-label={`Add ${product.name} to cart`}
              >
                <ShoppingCart className="h-4 w-4 sm:h-[17px] sm:w-[17px]" />
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#F05123] px-3 text-[12px] sm:text-[13px] font-bold text-white shadow-[0_4px_12px_rgba(240,81,35,0.28)] transition-all active:scale-[0.97] hover:bg-[#D94116] hover:shadow-[0_6px_16px_rgba(240,81,35,0.38)] cursor-pointer"
                title="1-Click Buy Now"
                aria-label={`Buy ${product.name} now`}
              >
                <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span>{isBn ? "এখনই কিনুন" : "Buy Now"}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
