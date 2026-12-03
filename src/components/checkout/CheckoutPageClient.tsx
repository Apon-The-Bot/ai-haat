"use client";


import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Zap, CheckCircle2, ArrowLeft, X, ExternalLink, MessageCircle, Mail, Smartphone, Wallet, Tag, CreditCard, Lock, Clock, AlertCircle, PlusCircle, Sparkles, Gift, Copy } from "@/components/animated-icons/lucide";
import { useCart } from "@/context/CartContext";
import { useCurrency } from "@/context/CurrencyContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { SafeImage } from "@/components/SafeImage";
import { COUPONS } from "@/data/coupons";
import { Coupon } from "@/types";
import { trackBeginCheckout, trackAddPaymentInfo } from "@/lib/analytics/client";
import { useMetaCheckout } from "@/components/analytics/useMetaCheckout";
import { sanitizeItem } from "@/lib/analytics/sanitize";
import { getAttribution } from "@/lib/analytics/attribution";
import { useCheckoutDraftCapture } from "@/hooks/useCheckoutDraftCapture";
import { DigitalGiftingSection, GiftFormData } from "@/components/checkout/DigitalGiftingSection";

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, subtotalBDT, clearCart, addToCart, restoreCart } = useCart();
  // Banner/hydration params: recovery (abandoned cart) and renewal (/renew/[token]). Never carry PII.
  const renewalParam = searchParams?.get("renewal") || null;
  const recoveryParam = searchParams?.get("recovered") || searchParams?.get("recovery") || (renewalParam === "1" || renewalParam === "invalid" || renewalParam === "already_renewed" ? "renewal-" + renewalParam : null);
  const [recoveryBannerOpen, setRecoveryBannerOpen] = useState<boolean>(!!recoveryParam);
  const recoveryHydratedRef = useRef(false);
  const [pendingRenewalCoupon, setPendingRenewalCoupon] = useState<string | null>(null);
  const { formatPrice } = useCurrency();
  const { user, openLoginModal, refreshUser } = useAuth();
  const { showToast } = useToast();

  // Renewal Context Detection
  const isRenewalMode = searchParams?.get("renewal") === "true";
  const renewOrderId = searchParams?.get("orderId") || searchParams?.get("renewOrderId");
  const renewKeyId = searchParams?.get("renewKeyId");
  const [isRenewalLoading, setIsRenewalLoading] = useState(false);

  // Form State
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "gateway">("gateway");
  const [fullName, setFullName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [deliveryMethod, setDeliveryMethod] = useState<"EMAIL" | "WHATSAPP" | "MESSENGER">("EMAIL");
  const [deliveryHandle, setDeliveryHandle] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Field-level Validation Errors
  const [formErrors, setFormErrors] = useState<{
    fullName?: string;
    email?: string;
    phone?: string;
    deliveryHandle?: string;
    wallet?: string;
  }>({});

  // Input Field References for Auto-focus & Scrolling
  const fullNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const deliveryHandleRef = useRef<HTMLInputElement>(null);
  const walletSectionRef = useRef<HTMLDivElement>(null);

  // Success Modal State
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [createdOrderId, setCreatedOrderId] = useState("");
  const [createdGiftToken, setCreatedGiftToken] = useState<string | null>(null);

  // Digital Gifting State
  const [giftData, setGiftData] = useState<GiftFormData>({
    isGift: false,
    recipientName: "",
    recipientEmail: "",
    recipientPhone: "",
    giftMessage: "",
    giftTheme: "neon",
    hidePriceOnGift: true,
  });

  // Coupon State
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountBDT: number;
    discountType?: string;
    discountValue?: number;
  } | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState("");
  const { flush: flushDraftCapture } = useCheckoutDraftCapture({
    name: fullName,
    email,
    phone,
    couponCode: appliedCoupon?.code || null,
    items: items.map((i) => ({
      productId: i.product.id,
      variantId: i.selectedVariation?.id && i.selectedVariation.id !== "default" ? i.selectedVariation.id : null,
      quantity: i.quantity,
    })),
  });

  // One-shot hydration of the cart from the httpOnly recovery cookie (cleared server-side on read).
  useEffect(() => {
    if (!recoveryParam || recoveryHydratedRef.current) return;
    if (recoveryParam !== "1" && recoveryParam !== "partial" && recoveryParam !== "renewal-1") return;
    recoveryHydratedRef.current = true;
    fetch("/api/checkout/recovery-cart", { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.items) && data.items.length > 0) restoreCart(data.items);
        if (data && typeof data.couponCode === "string" && data.couponCode) setPendingRenewalCoupon(data.couponCode);
      })
      .catch(() => { /* silent: checkout continues with the current cart */ });
  }, [recoveryParam, restoreCart]);

  // Populate customer info if logged in
  useEffect(() => {
    if (user) {
      if (!fullName) setFullName(user.name || "");
      if (email !== user.email) setEmail(user.email || "");
      if (!phone && user.phone) setPhone(user.phone);
    }
  }, [user]);

  // Set default payment method to wallet if user has sufficient funds
  useEffect(() => {
    if (user && (user.walletBalanceBDT || 0) >= subtotalBDT && subtotalBDT > 0) {
      setPaymentMethod("wallet");
    }
  }, [user, subtotalBDT]);

  // Auto-populate renewal item if user landed on checkout with empty cart
  useEffect(() => {
    if (!isRenewalMode || items.length > 0) return;
    const targetSlug = searchParams?.get("slug") || searchParams?.get("productId");
    if (!targetSlug) return;

    let isMounted = true;
    setIsRenewalLoading(true);
    fetch(`/api/products/${encodeURIComponent(targetSlug)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!isMounted || !data.product) return;
        const prod = data.product;
        const varId = searchParams?.get("varId") || searchParams?.get("variationId");
        const matchedVar =
          prod.variations?.find((v: any) => v.id === varId) ||
          prod.variations?.[0] ||
          ({
            id: "default",
            name: "Standard",
            priceBDT: prod.minPriceBDT,
            inStock: true,
          } as any);

        addToCart(prod, matchedVar, 1);
        showToast(`নবায়ন আইটেম "${prod.name}" কার্টে যুক্ত করা হয়েছে`, "success");
      })
      .catch((err) => console.warn("[Renewal Auto-Add Error]:", err))
      .finally(() => {
        if (isMounted) setIsRenewalLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isRenewalMode, items.length, searchParams, addToCart, showToast]);

  // Analytics: Track begin_checkout once on mount
  useMetaCheckout(!!user?.id, items.map((item) => ({
    productId: item.product.id,
    variationId: item.selectedVariation.id === "default" ? null : item.selectedVariation.id,
    quantity: item.quantity,
  })), appliedCoupon?.code);
  const checkoutTrackedRef = useRef(false);
  useEffect(() => {
    if (checkoutTrackedRef.current || items.length === 0) return;
    checkoutTrackedRef.current = true;
    try {
      const analyticsItems = items.map((i) => sanitizeItem({
        id: i.product.id,
        name: i.product.name,
        category: i.product.category,
        variant: i.selectedVariation.name,
        price: i.selectedVariation.priceBDT,
        quantity: i.quantity,
      }));
      trackBeginCheckout(analyticsItems, subtotalBDT, appliedCoupon?.code);
    } catch {}
  }, [items, subtotalBDT, appliedCoupon]);

  // Analytics: Track payment method selection
  const lastTrackedMethodRef = useRef<string>("");
  useEffect(() => {
    if (lastTrackedMethodRef.current === paymentMethod) return;
    if (items.length === 0) return;
    lastTrackedMethodRef.current = paymentMethod;
    try {
      const label = paymentMethod === "wallet" ? "Wallet" : "Gateway";
      const analyticsItems = items.map((i) => sanitizeItem({
        id: i.product.id,
        name: i.product.name,
        category: i.product.category,
        variant: i.selectedVariation.name,
        price: i.selectedVariation.priceBDT,
        quantity: i.quantity,
      }));
      trackAddPaymentInfo(label, analyticsItems, subtotalBDT);
    } catch {}
  }, [paymentMethod, items, subtotalBDT]);

  // Lifecycle Abandoned Cart Intent Tracking
  useEffect(() => {
    if (!email || !email.includes("@") || items.length === 0) return;
    const timeout = setTimeout(() => {
      fetch("/api/cart/abandon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          name: fullName.trim() || undefined,
          items: items.map((i) => ({
            productId: i.product.id,
            productName: i.product.name,
            variationId: i.selectedVariation?.id === "default" ? null : (i.selectedVariation?.id || null),
            variationName: i.selectedVariation?.name || "Standard",
            priceBDT: i.selectedVariation?.priceBDT || i.product.minPriceBDT,
            quantity: i.quantity,
            image: i.product.image,
          })),
          subtotalBDT,
          appliedCoupon: appliedCoupon?.code,
        }),
      }).catch(() => {});
    }, 1500);

    return () => clearTimeout(timeout);
  }, [email, phone, fullName, items, subtotalBDT, appliedCoupon]);

  const handleApplyCoupon = useCallback(async (code: string) => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) return;
    if (items.length === 0) return;

    setIsValidatingCoupon(true);
    setCouponError("");

    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanCode,
          items: items.map((i) => ({
            productId: i.product.id,
            variationId: i.selectedVariation?.id === "default" ? null : (i.selectedVariation?.id || null),
            productName: i.product.name,
            variationName: i.selectedVariation?.name || "Standard",
            quantity: i.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (res.ok && data.valid && data.coupon) {
        setAppliedCoupon({
          code: data.coupon.code,
          discountBDT: data.coupon.discountBDT || 0,
          discountType: data.coupon.discountType,
          discountValue: data.coupon.discountValue,
        });
        setCouponError("");
        showToast(
          `কুপন "${data.coupon.code}" সফলভাবে যুক্ত হয়েছে! ৳${data.coupon.discountBDT} ছাড়।`,
          "success"
        );
      } else {
        setCouponError(data.error || "কুপন কোডটি সঠিক নয় বা শর্ত পূরণ করেনি।");
        showToast(data.error || "অবৈধ কুপন কোড", "error");
      }
    } catch {
      // Local fallback
      const found = COUPONS.find((c) => c.code.toUpperCase() === cleanCode && c.isActive);
      if (found) {
        let disc = 0;
        if (found.discountType === "PERCENTAGE") {
          disc = Math.round((subtotalBDT * found.discountValue) / 100);
          if (found.maxDiscountBDT) disc = Math.min(disc, found.maxDiscountBDT);
        } else {
          disc = Math.min(found.discountValue, subtotalBDT);
        }
        if (subtotalBDT >= found.minOrderBDT) {
          setAppliedCoupon({
            code: found.code,
            discountBDT: disc,
            discountType: found.discountType,
            discountValue: found.discountValue,
          });
          setCouponError("");
          showToast(`কুপন "${found.code}" যুক্ত হয়েছে! ৳${disc} ছাড়।`, "success");
        } else {
          setCouponError(`এই কুপনের জন্য সর্বনিম্ন অর্ডার ৳${found.minOrderBDT} প্রয়োজন।`);
          showToast(`সর্বনিম্ন অর্ডার ৳${found.minOrderBDT} প্রয়োজন।`, "error");
        }
      } else {
        setCouponError("কুপন কোডটি সঠিক নয়।");
        showToast("কুপন কোডটি সঠিক নয়।", "error");
      }
    } finally {
      setIsValidatingCoupon(false);
    }
  }, [items, subtotalBDT, showToast]);

  // Renewal coupon: applied through the normal coupon flow once. Silent if invalid or expired.
  useEffect(() => {
    if (!pendingRenewalCoupon) return;
    setPendingRenewalCoupon(null);
    void handleApplyCoupon(pendingRenewalCoupon).catch(() => {});
  }, [pendingRenewalCoupon, handleApplyCoupon]);

  const returnedCoupon = searchParams?.get("coupon");
  const restoredCouponRef = useRef<string | null>(null);
  useEffect(() => {
    if (!returnedCoupon || !items.length || restoredCouponRef.current === returnedCoupon) return;
    restoredCouponRef.current = returnedCoupon;
    setCouponCodeInput(returnedCoupon);
    void handleApplyCoupon(returnedCoupon);
  }, [returnedCoupon, items.length, handleApplyCoupon]);

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError("");
    showToast("কুপন রিমুভ করা হয়েছে", "info");
  };

  const discountBDT = appliedCoupon ? appliedCoupon.discountBDT : 0;
  const finalTotalBDT = Math.max(0, subtotalBDT - discountBDT);

  const hasOutOfStockItems = items.some(
    (it) => it.product.inStock === false || it.selectedVariation.inStock === false
  );

  const walletBalance = user?.walletBalanceBDT || 0;
  const hasEnoughWalletBalance = user ? walletBalance >= finalTotalBDT : false;
  const walletShortage = Math.max(0, finalTotalBDT - walletBalance);

  const handlePlaceOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // 1. Guests may pay by gateway (email required); wallet payment needs an account.
    if (!user && paymentMethod === "wallet") {
      openLoginModal(window.location.pathname + window.location.search);
      return;
    }

    if (items.length === 0) {
      showToast("আপনার কার্ট খালি!", "error");
      return;
    }

    const hasOutOfStockItems = items.some(
      (it) => it.product.inStock === false || it.selectedVariation.inStock === false
    );
    if (hasOutOfStockItems) {
      showToast("কার্টে থাকা কিছু পণ্য স্টক আউট। অনুগ্রহ করে কার্ট এডিট করে পুনরায় চেষ্টা করুন।", "error");
      return;
    }

    const errors: typeof formErrors = {};
    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.replace(/[\s-]/g, "").trim();
    const billing = { name: cleanFullName, phone: cleanPhone };

    if (!cleanFullName) {
      errors.fullName = "দয়া করে আপনার পুরো নাম লিখুন।";
    }

    if (!cleanEmail) {
      errors.email = "দয়া করে আপনার ইমেইল অ্যাড্রেস লিখুন।";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      errors.email = "সঠিক ইমেইল ফরম্যাট দিন (যেমন: name@domain.com)।";
    }

    if (!cleanPhone) {
      errors.phone = "দয়া করে মোবাইল বা WhatsApp নম্বর দিন।";
    } else if (!/^(\+?88)?01[3-9]\d{8}$/.test(cleanPhone)) {
      errors.phone = "সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।";
    }

    if (deliveryMethod === "WHATSAPP" && !cleanPhone && !deliveryHandle.trim()) {
      errors.deliveryHandle = "দয়া করে হোয়াটসঅ্যাপ ডেলিভারি নম্বর প্রদান করুন।";
    }

    if (deliveryMethod === "MESSENGER" && !deliveryHandle.trim()) {
      errors.deliveryHandle = "দয়া করে আপনার ফেসবুক প্রোফাইল লিংক বা ইউজারনেম দিন।";
    }

    if (paymentMethod === "wallet" && !hasEnoughWalletBalance) {
      errors.wallet = `ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান: ৳${walletBalance}, প্রয়োজন: ৳${finalTotalBDT})। ওয়ালেট রিচার্জ করুন অথবা অনলাইন গেটওয়ে সিলেক্ট করুন।`;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      
      // Auto-scroll and focus to the first invalid field
      if (errors.fullName && fullNameRef.current) {
        fullNameRef.current.focus();
        fullNameRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.email && emailRef.current) {
        emailRef.current.focus();
        emailRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.phone && phoneRef.current) {
        phoneRef.current.focus();
        phoneRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.deliveryHandle && deliveryHandleRef.current) {
        deliveryHandleRef.current.focus();
        deliveryHandleRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (errors.wallet && walletSectionRef.current) {
        walletSectionRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      const firstErrorMsg = Object.values(errors)[0];
      showToast(firstErrorMsg, "error");
      return;
    }

    // Clear previous errors if validation passes
    setFormErrors({});

    if (giftData.isGift && !giftData.recipientName.trim()) {
      showToast("দয়া করে উপহার প্রাপক বন্ধুর নাম লিখুন।", "error");
      return;
    }

    if (isSubmitting) return;
    setIsSubmitting(true);

    const effectiveDeliveryHandle =
      deliveryMethod === "WHATSAPP"
        ? deliveryHandle.trim() || cleanPhone
        : deliveryMethod === "MESSENGER"
        ? deliveryHandle.trim()
        : cleanEmail;

    const fullOrderNotes = [
      notes.trim() ? `Note: ${notes.trim()}` : "",
      `Preferred Delivery: ${deliveryMethod} (${effectiveDeliveryHandle})`,
      giftData.isGift ? `[GIFT ORDER for ${giftData.recipientName.trim()}]` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    let realOrderId = "";
    flushDraftCapture();

    // 2. Save order in backend and receive authoritative Order Number
    try {
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: cleanFullName,
          customerEmail: cleanEmail,
          customerPhone: cleanPhone,
          items: items.map((i) => ({
            productId: i.product.id,
            productName: i.product.name,
            name: i.product.name,
            variationId: i.selectedVariation?.id === "default" ? null : (i.selectedVariation?.id || null),
            variationName: i.selectedVariation?.name || "Standard",
            priceBDT: i.selectedVariation?.priceBDT || i.product.minPriceBDT,
            quantity: i.quantity,
            image: i.product.image,
          })),
          subtotalBDT,
          discountBDT,
          couponCode: appliedCoupon?.code || null,
          totalBDT: finalTotalBDT,
          paymentMethod,
          senderNumber: paymentMethod === "wallet" ? "WALLET" : "GATEWAY",
          trxId: paymentMethod === "wallet" ? "WAL_PENDING" : "GATEWAY_PENDING",
          notes: fullOrderNotes,
          isRenewal: isRenewalMode,
          renewedFromOrderId: renewOrderId || null,
          renewedFromKeyId: renewKeyId || null,
          renewalContext: isRenewalMode ? `Renewal of Order #${renewOrderId}` : null,
          // Direct Product Gifting
          isGift: giftData.isGift,
          recipientName: giftData.isGift ? giftData.recipientName.trim() : null,
          recipientEmail: giftData.isGift ? giftData.recipientEmail.trim() : null,
          recipientPhone: giftData.isGift ? giftData.recipientPhone.trim() : null,
          giftMessage: giftData.isGift ? giftData.giftMessage.trim() : null,
          giftTheme: giftData.isGift ? giftData.giftTheme : "neon",
          hidePriceOnGift: giftData.isGift ? giftData.hidePriceOnGift : true,
          // Marketing Attribution
          ...getAttribution(),
        }),
      });

      const orderData = await orderRes.json();
      if (orderRes.status === 401) {
        openLoginModal(window.location.pathname + window.location.search);
        return;
      }
      if (!orderRes.ok || !orderData.success) {
        showToast(orderData.error || "অর্ডার তৈরি করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।", "error");
        setIsSubmitting(false);
        return;
      }

      // Draft is no longer needed: clear the httpOnly draft cookie server-side (fire-and-forget).
      fetch("/api/checkout/capture-draft", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
      if (orderData.giftClaimToken) {
        setCreatedGiftToken(orderData.giftClaimToken);
      }

      realOrderId = orderData.order?.orderNumber || orderData.order?.id;
      if (!realOrderId) {
        showToast("অর্ডার আইডি পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।", "error");
        setIsSubmitting(false);
        return;
      }
    } catch (e) {
      console.error("[Order Save Error]:", e);
      showToast("নেটওয়ার্ক সমস্যার কারণে অর্ডার তৈরি করা যায়নি।", "error");
      setIsSubmitting(false);
      return;
    }

    // 3. EXPRESS WALLET PAYMENT FLOW
    if (paymentMethod === "wallet") {
      if (!hasEnoughWalletBalance) {
        showToast(
          `ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান: ৳${walletBalance}, প্রয়োজন: ৳${finalTotalBDT})।`,
          "error"
        );
        setIsSubmitting(false);
        return;
      }

      try {
        const wRes = await fetch("/api/wallet/purchase", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: realOrderId,
            amountBDT: finalTotalBDT,
            customerEmail: cleanEmail,
          }),
        });

        const wData = await wRes.json();
        if (!wRes.ok || !wData.success) {
          showToast(wData.error || "ওয়ালেট পেমেন্ট ব্যর্থ হয়েছে।", "error");
          setIsSubmitting(false);
          return;
        }

        refreshUser();
        clearCart();
        window.location.href = `/checkout/success?orderId=${encodeURIComponent(
          realOrderId
        )}&status=completed&trxId=WAL-${encodeURIComponent(realOrderId)}`;
        return;
      } catch (err) {
        console.error("Wallet checkout error:", err);
        showToast("ওয়ালেট পেমেন্টে সমস্যা হয়েছে। আবার চেষ্টা করুন।", "error");
        setIsSubmitting(false);
        return;
      }
    }

    // 4. Automated hosted payment gateway flow (bKash, Nagad, Rocket, Cards)
    if (paymentMethod === "gateway") {
      try {
        const res = await fetch("/api/payment/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: realOrderId,
            amount: finalTotalBDT,
            customerName: cleanFullName,
            customerEmail: cleanEmail,
            customerPhone: cleanPhone,
            billing,
            metadata: {
              deliveryMethod,
              deliveryDestination: effectiveDeliveryHandle,
              userId: user?.id ?? null,
            },
          }),
        });

        const data = await res.json();

        if (data.success && data.pp_url) {
          clearCart();
          window.location.href = data.pp_url;
          return;
        } else {
          showToast(
            data.message || data.error || "অনলাইন পেমেন্ট গেটওয়ে সংযোগ ব্যর্থ হয়েছে।",
            "error"
          );
          setIsSubmitting(false);
          return;
        }
      } catch (err) {
        console.error("Gateway redirect error:", err);
        showToast("অনলাইন পেমেন্ট গেটওয়েতে সংযোগ করতে পারছে না।", "error");
        setIsSubmitting(false);
        return;
      }
    }

    setCreatedOrderId(realOrderId);
    setIsSubmitting(false);
    setIsSuccessModalOpen(true);
    clearCart();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 sm:py-12">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 space-y-6">
        
        {/* HEADER */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E8E8EE]">
          <div className="flex items-center gap-3">
            <Link
              href="/cart"
              className="p-2 rounded-xl bg-white border border-[#E8E8EE] text-[#7A8190] hover:text-[#1A1D26] hover:bg-gray-50 transition-colors shadow-2xs"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-[#1A1D26] tracking-tight">
                অর্ডার চেকআউট
              </h1>
              <p className="text-xs text-[#7A8190]">
                ইনস্ট্যান্ট অটো-ডেলিভারি • ১০০% রিপ্লেসমেন্ট ওয়ারেন্টি • ২৫৬-বিট এনক্রিপশন
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200 shadow-2xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>256-Bit SSL Encrypted & Verified</span>
          </div>
        </div>

        {/* RENEWAL NOTICE BANNER */}
        {isRenewalMode && (
          <div className="bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-orange-500/5 border border-orange-200/90 p-4 sm:p-5 rounded-2xl flex items-center gap-3.5 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-[#FC5C03] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-900 text-sm sm:text-base">
                  সাবস্ক্রিপশন রিনিউয়াল মোড (1-Click Renewal)
                </span>
                {renewOrderId && (
                  <span className="text-[11px] font-mono px-2 py-0.5 bg-orange-100 text-[#FC5C03] rounded-md font-semibold">
                    পূর্বের অর্ডার #{renewOrderId}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600">
                এই অর্ডারে আপনার পূর্বের সাবস্ক্রিপশন আইডি ও ক্রেডেনশিয়াল হিস্ট্রির সাথে নতুন মেয়াদ যুক্ত করা হবে।
              </p>
            </div>
          </div>
        )}

      {recoveryBannerOpen && recoveryParam && (
        <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
          <p>
            {recoveryParam === "renewal-1"
              ? "আপনার রিনিউয়াল প্রোডাক্ট কার্টে যোগ করা হয়েছে।"
              : recoveryParam === "renewal-already_renewed"
              ? "এই সাবস্ক্রিপশনটি ইতিমধ্যেই রিনিউ করা হয়েছে। নতুন করে অর্ডার করতে প্রোডাক্ট পেজ ভিজিট করুন।"
              : recoveryParam === "renewal-invalid"
              ? "রিনিউয়াল লিংকটি সঠিক নয় অথবা বাতিল করা হয়েছে।"
              : recoveryParam === "partial"
              ? "আপনার আগের সিলেক্ট করা উপলব্ধ প্রোডাক্টগুলো কার্টে যোগ করা হয়েছে (কিছু আইটেম স্টকে না থাকায় বাদ দেওয়া হয়েছে)।"
              : recoveryParam === "1"
                ? "আপনার আগের সিলেক্ট করা প্রোডাক্টগুলো কার্টে যোগ করা হয়েছে।"
                : "রিকভারি লিংকটির মেয়াদ শেষ হয়ে গেছে অথবা অর্ডারটি আগেই সম্পন্ন হয়েছে।"}
          </p>
          <button type="button" onClick={() => setRecoveryBannerOpen(false)} className="shrink-0 font-bold text-violet-700" aria-label="বন্ধ করুন">×</button>
        </div>
      )}
        {isRenewalLoading ? (
          <div className="py-20 text-center bg-white rounded-3xl border border-[#E8E8EE] max-w-lg mx-auto p-8 shadow-2xs space-y-3">
            <div className="w-8 h-8 border-3 border-[#FC5C03] border-t-transparent rounded-full animate-spin mx-auto" />
            <h3 className="text-sm font-bold text-slate-800">নবায়নকৃত সাবস্ক্রিপশন লোড হচ্ছে...</h3>
            <p className="text-xs text-slate-500">অনুগ্রহ করে একটু অপেক্ষা করুন</p>
          </div>
        ) : items.length > 0 ? (
          <form onSubmit={handlePlaceOrder}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
              
              {/* LEFT COLUMN: Customer Info, Delivery Selector, Payment Method (7 Cols) */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* 1. Customer Details (Auto-prefilled from session) */}
                <div className="bg-white rounded-3xl border border-[#E8E8EE] p-5 sm:p-7 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <h3 className="text-sm sm:text-base font-bold text-[#1A1D26] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#FFF2E8] text-[#FC5C03] flex items-center justify-center text-xs font-black">
                        1
                      </span>
                      <span>ক্রেতার তথ্য</span>
                    </h3>
                    {user ? (
                      <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        লগইন অ্যাকাউন্ট তথ্য সংযুক্ত
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLoginModal("/checkout")}
                        className="text-xs font-bold text-[#FC5C03] hover:underline"
                      >
                        দ্রুত লগইন করুন →
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-[#1A1D26] mb-1.5">
                        পুরো নাম <span className="text-rose-500">*</span>
                      </label>
                      <input
                        ref={fullNameRef}
                        type="text"
                        required
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (formErrors.fullName) setFormErrors((prev) => ({ ...prev, fullName: undefined }));
                        }}
                        placeholder="আপনার পুরো নাম লিখুন"
                        className={`w-full text-xs sm:text-sm p-3 rounded-xl border transition-all font-medium focus:outline-none ${
                          formErrors.fullName
                            ? "border-rose-500 bg-rose-50/40 ring-2 ring-rose-500/20"
                            : "bg-gray-50 border-gray-200 focus:border-[#FC5C03] focus:bg-white"
                        }`}
                      />
                      {formErrors.fullName && (
                        <p className="text-[11.5px] font-bold text-rose-600 flex items-center gap-1.5 mt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{formErrors.fullName}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#1A1D26] mb-1.5">
                        ইমেইল অ্যাড্রেস <span className="text-rose-500">*</span>
                      </label>
                      <input
                        ref={emailRef}
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        readOnly
                        placeholder="yourname@gmail.com"
                        className={`w-full text-xs sm:text-sm p-3 rounded-xl border transition-all font-medium focus:outline-none ${
                          formErrors.email
                            ? "border-rose-500 bg-rose-50/40 ring-2 ring-rose-500/20"
                            : "bg-gray-50 border-gray-200 focus:border-[#FC5C03] focus:bg-white"
                        }`}
                      />
                      {formErrors.email && (
                        <p className="text-[11.5px] font-bold text-rose-600 flex items-center gap-1.5 mt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{formErrors.email}</span>
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-[#1A1D26]">
                          মোবাইল / WhatsApp নাম্বার <span className="text-rose-500">*</span>
                        </label>
                        <span className="text-[10.5px] text-gray-400 font-medium">যেমন: 01700000000</span>
                      </div>
                      <input
                        ref={phoneRef}
                        type="tel"
                        required
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (formErrors.phone) setFormErrors((prev) => ({ ...prev, phone: undefined }));
                        }}
                        placeholder="01XXXXXXXXX"
                        className={`w-full text-xs sm:text-sm p-3 rounded-xl border transition-all font-medium focus:outline-none ${
                          formErrors.phone
                            ? "border-rose-500 bg-rose-50/40 ring-2 ring-rose-500/20"
                            : "bg-gray-50 border-gray-200 focus:border-[#FC5C03] focus:bg-white"
                        }`}
                      />
                      {formErrors.phone && (
                        <p className="text-[11.5px] font-bold text-rose-600 flex items-center gap-1.5 mt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{formErrors.phone}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Delivery Destination Selector (Email, WhatsApp, Messenger) */}
                <div className="bg-white rounded-3xl border border-[#E8E8EE] p-5 sm:p-7 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <h3 className="text-sm sm:text-base font-bold text-[#1A1D26] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#FFF2E8] text-[#FC5C03] flex items-center justify-center text-xs font-black">
                        2
                      </span>
                      <span>ডিজিটাল ডেলিভারি মাধ্যম</span>
                    </h3>
                    <span className="text-[11px] font-bold text-[#FC5C03] bg-[#FFF2E8] px-2 py-0.5 rounded-full">
                      ইনস্ট্যান্ট ডেলিভারি
                    </span>
                  </div>

                  <p className="text-xs text-gray-500">
                    অর্ডার সম্পন্ন হওয়ার পর লাইসেন্স কি, লগইন ইনফো ও ইনভয়েস কোন মাধ্যমে পেতে চান সিলেক্ট করুন:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Option A: Email */}
                    <div
                      onClick={() => {
                        setDeliveryMethod("EMAIL");
                        if (formErrors.deliveryHandle) setFormErrors((prev) => ({ ...prev, deliveryHandle: undefined }));
                      }}
                      className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between gap-2 text-left ${
                        deliveryMethod === "EMAIL"
                          ? "border-[#FC5C03] bg-[#FFF9F5] shadow-xs"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-xl bg-orange-100 text-[#FC5C03] flex items-center justify-center">
                          <Mail className="w-4 h-4" />
                        </div>
                        <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center border-[#FC5C03]">
                          {deliveryMethod === "EMAIL" && (
                            <div className="w-2 h-2 rounded-full bg-[#FC5C03]" />
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#1A1D26] block">
                          ইমেইল ও ভল্ট
                        </span>
                        <span className="text-[10.5px] text-gray-500">
                          ইনবক্স ও ড্যাশবোর্ড
                        </span>
                      </div>
                    </div>

                    {/* Option B: WhatsApp */}
                    <div
                      onClick={() => {
                        setDeliveryMethod("WHATSAPP");
                        if (formErrors.deliveryHandle) setFormErrors((prev) => ({ ...prev, deliveryHandle: undefined }));
                      }}
                      className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between gap-2 text-left ${
                        deliveryMethod === "WHATSAPP"
                          ? "border-[#FC5C03] bg-[#FFF9F5] shadow-xs"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                          <Smartphone className="w-4 h-4" />
                        </div>
                        <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center border-[#FC5C03]">
                          {deliveryMethod === "WHATSAPP" && (
                            <div className="w-2 h-2 rounded-full bg-[#FC5C03]" />
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#1A1D26] block">
                          হোয়াটসঅ্যাপ
                        </span>
                        <span className="text-[10.5px] text-gray-500">
                          সরাসরি WhatsApp মেসেজ
                        </span>
                      </div>
                    </div>

                    {/* Option C: Messenger */}
                    <div
                      onClick={() => {
                        setDeliveryMethod("MESSENGER");
                        if (formErrors.deliveryHandle) setFormErrors((prev) => ({ ...prev, deliveryHandle: undefined }));
                      }}
                      className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between gap-2 text-left ${
                        deliveryMethod === "MESSENGER"
                          ? "border-[#FC5C03] bg-[#FFF9F5] shadow-xs"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                          <MessageCircle className="w-4 h-4" />
                        </div>
                        <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center border-[#FC5C03]">
                          {deliveryMethod === "MESSENGER" && (
                            <div className="w-2 h-2 rounded-full bg-[#FC5C03]" />
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#1A1D26] block">
                          মেসেঞ্জার
                        </span>
                        <span className="text-[10.5px] text-gray-500">
                          Facebook Messenger
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dynamic delivery destination input if WhatsApp or Messenger */}
                  {deliveryMethod === "WHATSAPP" && (
                    <div className="pt-2">
                      <label className="block text-xs font-bold text-[#1A1D26] mb-1">
                        হোয়াটসঅ্যাপ ডেলিভারি নাম্বার (যদি মোবাইল নাম্বারের চেয়ে ভিন্ন হয়):
                      </label>
                      <input
                        ref={deliveryHandleRef}
                        type="tel"
                        value={deliveryHandle}
                        onChange={(e) => {
                          setDeliveryHandle(e.target.value);
                          if (formErrors.deliveryHandle) setFormErrors((prev) => ({ ...prev, deliveryHandle: undefined }));
                        }}
                        placeholder={phone || "+8801XXXXXXXXX"}
                        className={`w-full text-xs p-2.5 rounded-xl border transition-all focus:outline-none ${
                          formErrors.deliveryHandle
                            ? "border-rose-500 bg-rose-50/40 ring-2 ring-rose-500/20"
                            : "bg-gray-50 border-gray-200 focus:border-[#FC5C03] focus:bg-white"
                        }`}
                      />
                      {formErrors.deliveryHandle && (
                        <p className="text-[11.5px] font-bold text-rose-600 flex items-center gap-1.5 mt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{formErrors.deliveryHandle}</span>
                        </p>
                      )}
                    </div>
                  )}

                  {deliveryMethod === "MESSENGER" && (
                    <div className="pt-2">
                      <label className="block text-xs font-bold text-[#1A1D26] mb-1">
                        ফেসবুক প্রোফাইল লিংক বা ইউজারনেম: <span className="text-rose-500">*</span>
                      </label>
                      <input
                        ref={deliveryHandleRef}
                        type="text"
                        value={deliveryHandle}
                        onChange={(e) => {
                          setDeliveryHandle(e.target.value);
                          if (formErrors.deliveryHandle) setFormErrors((prev) => ({ ...prev, deliveryHandle: undefined }));
                        }}
                        placeholder="facebook.com/username অথবা আপনার ইউজারনেম"
                        className={`w-full text-xs p-2.5 rounded-xl border transition-all focus:outline-none ${
                          formErrors.deliveryHandle
                            ? "border-rose-500 bg-rose-50/40 ring-2 ring-rose-500/20"
                            : "bg-gray-50 border-gray-200 focus:border-[#FC5C03] focus:bg-white"
                        }`}
                      />
                      {formErrors.deliveryHandle && (
                        <p className="text-[11.5px] font-bold text-rose-600 flex items-center gap-1.5 mt-1.5 animate-in fade-in slide-in-from-top-1 duration-200">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{formErrors.deliveryHandle}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-[#1A1D26] mb-1">
                      বিশেষ নির্দেশনা / কাস্টম নোট (ঐচ্ছিক):
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="অর্ডারের সাথে কোনো বিশেষ নোট দিতে চাইলে লিখুন..."
                      className="w-full text-xs p-2.5 bg-gray-50 rounded-xl border border-gray-200 focus:outline-none focus:border-[#FC5C03] focus:bg-white"
                    />
                  </div>
                </div>

                {/* Direct Digital Gifting to a Friend */}
                <DigitalGiftingSection
                  formData={giftData}
                  onChange={(updates) => setGiftData((prev) => ({ ...prev, ...updates }))}
                />

                {/* 3. Payment Method: Express Wallet vs Automated Gateway */}
                <div ref={walletSectionRef} className="bg-white rounded-3xl border border-[#E8E8EE] p-5 sm:p-7 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <h3 className="text-sm sm:text-base font-bold text-[#1A1D26] flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#FFF2E8] text-[#FC5C03] flex items-center justify-center text-xs font-black">
                        3
                      </span>
                      <span>পেমেন্ট মেথড নির্বাচন</span>
                    </h3>
                  </div>

                  {formErrors.wallet && (
                    <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 text-xs text-rose-800 font-bold flex items-center gap-2 animate-in fade-in">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{formErrors.wallet}</span>
                    </div>
                  )}

                  <div className="space-y-3">
                    {/* OPTION 1: EXPRESS 1-CLICK WALLET CHECKOUT */}
                    <div
                      onClick={() => {
                        if (user) {
                          setPaymentMethod("wallet");
                          if (formErrors.wallet) setFormErrors((prev) => ({ ...prev, wallet: undefined }));
                        } else {
                          openLoginModal("/checkout");
                        }
                      }}
                      className={`p-4 sm:p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                        paymentMethod === "wallet"
                          ? "border-[#FC5C03] bg-[#FFF9F5] shadow-xs"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-2xl bg-[#1A1D26] text-[#FC5C03] flex items-center justify-center shrink-0 shadow-xs font-black text-base">
                            ৳
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-[#1A1D26]">
                                AI Haat Wallet (Express 1-Click Pay)
                              </span>
                              <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-[#1A1D26] text-[#FC5C03] rounded-full">
                                Fastest
                              </span>
                            </div>

                            {user ? (
                              <div className="pt-1 text-xs">
                                <span className="text-gray-500">
                                  বর্তমান ব্যালেন্স:{" "}
                                  <strong className="text-[#1A1D26]">
                                    {formatPrice(walletBalance)}
                                  </strong>
                                </span>
                                {hasEnoughWalletBalance ? (
                                  <span className="text-emerald-600 font-bold ml-2">
                                    (পর্যাপ্ত ব্যালেন্স আছে ✓)
                                  </span>
                                ) : (
                                  <span className="text-red-600 font-bold ml-2">
                                    (৳{walletShortage} কম আছে)
                                  </span>
                                )}
                              </div>
                            ) : (
                              <p className="text-xs text-gray-500 pt-1">
                                ওয়ালেট ব্যালেন্স ব্যবহারের জন্য লগইন করুন।
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 border-[#FC5C03]">
                          {paymentMethod === "wallet" && (
                            <div className="w-2.5 h-2.5 rounded-full bg-[#FC5C03]" />
                          )}
                        </div>
                      </div>

                      {/* Insufficient balance warning + top up link */}
                      {user && paymentMethod === "wallet" && !hasEnoughWalletBalance && (
                        <div className="mt-3 p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              অর্ডার সম্পন্ন করতে আরো ৳{walletShortage} ব্যালেন্স রিচার্জ করুন।
                            </span>
                          </div>
                          <Link
                            href="/wallet"
                            target="_blank"
                            className="px-3 py-1 bg-[#1A1D26] text-white rounded-lg font-bold hover:bg-black transition-colors shrink-0 flex items-center gap-1"
                          >
                            <PlusCircle className="w-3 h-3 text-[#FC5C03]" />
                            <span>রিচার্জ করুন</span>
                          </Link>
                        </div>
                      )}
                    </div>

                    {/* OPTION 2: AUTOMATED HOSTED PAYMENT GATEWAY */}
                    <div
                      onClick={() => {
                        setPaymentMethod("gateway");
                        if (formErrors.wallet) setFormErrors((prev) => ({ ...prev, wallet: undefined }));
                      }}
                      className={`p-4 sm:p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                        paymentMethod === "gateway"
                          ? "border-[#FC5C03] bg-[#FFF9F5] shadow-xs"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-2xl bg-[#FC5C03] text-white flex items-center justify-center shrink-0 shadow-xs">
                            <Zap className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-[#1A1D26]">
                                অনলাইন পেমেন্ট গেটওয়ে
                              </span>
                              <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-[#FC5C03] text-white rounded-full">
                                Instant Auto
                              </span>
                            </div>

                            <p className="text-xs text-gray-500 pt-0.5">
                              bKash, Nagad, Rocket, Upay, Visa, MasterCard ও ইন্টারনেট ব্যাংকিং।
                            </p>

                            {/* Method Badges */}
                            <div className="flex items-center gap-1.5 flex-wrap pt-2">
                              <span className="px-2 py-0.5 bg-pink-50 text-[#E2136E] border border-pink-200 text-[10px] font-bold rounded-md">
                                bKash
                              </span>
                              <span className="px-2 py-0.5 bg-orange-50 text-[#F7941D] border border-orange-200 text-[10px] font-bold rounded-md">
                                Nagad
                              </span>
                              <span className="px-2 py-0.5 bg-purple-50 text-[#8C3494] border border-purple-200 text-[10px] font-bold rounded-md">
                                Rocket
                              </span>
                              <span className="px-2 py-0.5 bg-blue-50 text-[#002D62] border border-blue-200 text-[10px] font-bold rounded-md">
                                Upay
                              </span>
                              <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold rounded-md">
                                Cards & Banks
                              </span>
                            </div>
                            <img
                              src="/images/payments/eps-checkout-methods.png"
                              alt="Pay with EPS, cards, Rocket and other supported methods"
                              className="mt-3 h-auto max-w-full rounded-xl border border-slate-100 object-contain"
                              loading="lazy"
                            />
                          </div>
                        </div>

                        <div className="w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 border-[#FC5C03]">
                          {paymentMethod === "gateway" && (
                            <div className="w-2.5 h-2.5 rounded-full bg-[#FC5C03]" />
                          )}
                        </div>
                      </div>
                    </div>

                  </div>
                </div>

              </div>

              {/* RIGHT COLUMN: Order Summary, Coupon Validation & CTA (5 Cols) */}
              <div className="lg:col-span-5 space-y-5 sticky top-[80px]">
                
                <div className="bg-white rounded-3xl border border-[#E8E8EE] p-5 sm:p-7 shadow-2xs space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                    <h3 className="text-base font-black text-[#1A1D26]">
                      অর্ডার সামারি ({items.length} {items.length === 1 ? "Item" : "Items"})
                    </h3>
                    <Link
                      href="/cart"
                      className="text-xs font-bold text-[#FC5C03] hover:underline"
                    >
                      এডিট কার্ট
                    </Link>
                  </div>

                  {/* Itemized Order List */}
                  <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto pr-1">
                    {items.map((item) => (
                      <div
                        key={`${item.product.id}-${item.selectedVariation.id}`}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-11 h-11 relative rounded-xl overflow-hidden border border-gray-200 bg-gray-50 shrink-0">
                            <SafeImage
                              src={item.product.image}
                              alt={item.product.name}
                              aspectRatio="1/1"
                              objectFit="cover"
                              sizes="44px"
                            />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-[#1A1D26] truncate">
                              {item.product.name}
                            </h4>
                            <span className="text-[10.5px] text-gray-500 block truncate">
                              {item.selectedVariation.name} × {item.quantity}
                            </span>
                            {(item.product.inStock === false || item.selectedVariation.inStock === false) && (
                              <span className="text-[10px] font-bold text-rose-600 block mt-0.5">
                                ⚠️ পণ্যটি বর্তমানে স্টক আউট
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="text-xs font-bold text-slate-900 shrink-0">
                          {formatPrice(item.selectedVariation.priceBDT * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Coupon Validation Input in Checkout */}
                  <div className="pt-2 border-t border-gray-100">
                    <label className="block text-xs font-bold text-[#1A1D26] mb-1.5">
                      কুপন ডিসকাউন্ট কোড
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={couponCodeInput}
                          onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                          placeholder="PROMO CODE"
                          className="w-full pl-8 pr-2 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-mono uppercase focus:outline-none focus:border-[#FC5C03]"
                        />
                      </div>
                      {appliedCoupon ? (
                        <button
                          type="button"
                          onClick={handleRemoveCoupon}
                          className="px-3 py-2 bg-red-100 text-red-700 text-xs font-bold rounded-xl hover:bg-red-200 transition-colors cursor-pointer"
                        >
                          রিমুভ
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isValidatingCoupon || !couponCodeInput.trim()}
                          onClick={() => handleApplyCoupon(couponCodeInput)}
                          className="px-4 py-2 bg-[#1A1D26] hover:bg-black disabled:bg-gray-300 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isValidatingCoupon ? "..." : "এপ্লাই"}
                        </button>
                      )}
                    </div>
                    {couponError && (
                      <p className="text-[11px] text-red-500 font-semibold mt-1">
                        {couponError}
                      </p>
                    )}
                  </div>

                  {/* Pricing Breakdown */}
                  <div className="pt-2 border-t border-gray-100 space-y-2.5 text-xs sm:text-sm">
                    <div className="flex justify-between text-gray-600">
                      <span>সাবটোটাল</span>
                      <span className="font-bold text-[#1A1D26]">{formatPrice(subtotalBDT)}</span>
                    </div>

                    {discountBDT > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span className="flex items-center gap-1">
                          <Tag className="w-3.5 h-3.5" />
                          <span>কুপন ছাড় ({appliedCoupon?.code})</span>
                        </span>
                        <span>-{formatPrice(discountBDT)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-gray-600">
                      <span>ডেলিভারি চার্জ</span>
                      <span className="font-bold text-emerald-600 uppercase text-[11px] bg-emerald-50 px-2 py-0.5 rounded">
                        ফ্রি
                      </span>
                    </div>

                    <div className="flex justify-between text-sm sm:text-base font-black text-[#1A1D26] pt-3 border-t border-gray-200">
                      <span>সর্বমোট প্রদেয় মূল্য</span>
                      <span className="text-[#FC5C03] text-xl">{formatPrice(finalTotalBDT)}</span>
                    </div>
                  </div>

                  {/* Out of stock alert */}
                  {hasOutOfStockItems && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>কার্টে থাকা কিছু পণ্য স্টক আউট। অনুগ্রহ করে কার্ট এডিট করুন।</span>
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting || hasOutOfStockItems}
                    className={`w-full py-4 text-white text-xs sm:text-sm font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 ${
                      hasOutOfStockItems
                        ? "bg-gray-300 cursor-not-allowed text-gray-500 shadow-none"
                        : "bg-[#FC5C03] hover:bg-[#EC4001] disabled:bg-gray-400 hover:shadow-md cursor-pointer disabled:opacity-60"
                    }`}
                  >
                    {isSubmitting ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : hasOutOfStockItems ? (
                      <span>স্টক আউট পণ্য কার্ট থেকে সরান</span>
                    ) : paymentMethod === "wallet" ? (
                      <span className="flex items-center gap-2">
                        <Wallet className="w-4 h-4" />
                        <span>১-ক্লিক ওয়ালেট পে ({formatPrice(finalTotalBDT)})</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Zap className="w-4 h-4" />
                        <span>পেমেন্ট ও অর্ডার সম্পন্ন করুন ({formatPrice(finalTotalBDT)})</span>
                      </span>
                    )}
                  </button>

                  <div className="pt-2 text-center">
                    <p className="text-[11px] text-gray-400 flex items-center justify-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-600" />
                      <span>সকল ট্রানজেকশন ১০০% নিরাপদ ও এনক্রিপ্টেড</span>
                    </p>
                  </div>

                </div>

              </div>

            </div>
          </form>
        ) : (
          <div className="py-20 text-center bg-white rounded-3xl border border-[#E8E8EE] max-w-lg mx-auto p-8 shadow-2xs space-y-4">
            <h2 className="text-base font-bold text-[#1A1D26]">আপনার কার্ট বর্তমানে খালি</h2>
            <Link
              href="/shop"
              className="inline-block px-6 py-3 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
            >
              প্রোডাক্ট শপে যান
            </Link>
          </div>
        )}

      </div>

      {/* SUCCESS MODAL */}
      {isSuccessModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 text-center shadow-2xl border border-gray-100 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#1A1D26]">
                অর্ডার সফলভাবে গ্রহণ করা হয়েছে!
              </h3>
              <p className="text-xs text-gray-500 font-mono mt-1">Order #{createdOrderId}</p>
            </div>
            <p className="text-xs text-gray-600 leading-relaxed">
              আপনার অর্ডারটি সিস্টেমে যুক্ত হয়েছে। ৫ থেকে ১৫ মিনিটের মধ্যে আপনার ডিজিটাল ভল্ট ও {deliveryMethod === "EMAIL" ? "ইমেইলে" : deliveryMethod === "WHATSAPP" ? "হোয়াটসঅ্যাপে" : "মেসেঞ্জারে"} ডেলিভারি করা হবে।
            </p>

            {createdGiftToken && (
              <div className="p-4 bg-orange-50/90 rounded-2xl border border-orange-200 text-left space-y-2.5 animate-in fade-in">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#FC5C03]">
                  <Gift className="w-4 h-4" />
                  <span>বন্ধুকে দেওয়ার জন্য সরাসরি গিফট লিঙ্ক:</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${typeof window !== "undefined" ? window.location.origin : "https://aihaat.shop"}/gift/${createdGiftToken}`}
                    className="flex-1 font-mono text-[11px] bg-white p-2 rounded-xl border border-orange-200 text-slate-800 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/gift/${createdGiftToken}`;
                      try {
                        if (navigator.clipboard?.writeText) {
                          navigator.clipboard.writeText(url);
                        } else {
                          const textarea = document.createElement("textarea");
                          textarea.value = url;
                          textarea.style.position = "fixed";
                          textarea.style.opacity = "0";
                          document.body.appendChild(textarea);
                          textarea.select();
                          document.execCommand("copy");
                          document.body.removeChild(textarea);
                        }
                        showToast("গিফট লিঙ্ক কপি করা হয়েছে!", "success");
                      } catch {
                        showToast("গিফট লিঙ্ক কপি করা হয়েছে!", "success");
                      }
                    }}
                    className="px-3 py-2 bg-[#FC5C03] hover:bg-orange-600 text-white text-xs font-bold rounded-xl flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>কপি</span>
                  </button>
                </div>
                <a
                  href={`https://api.whatsapp.com/send?${
                    giftData.recipientPhone ? `phone=${giftData.recipientPhone.replace(/\D/g, "")}&` : ""
                  }text=${encodeURIComponent(
                    `Hey ${giftData.recipientName || "friend"}! 🎁 আপনার জন্য একটি বিশেষ উপহার পাঠানো হয়েছে: ${
                      typeof window !== "undefined" ? window.location.origin : "https://aihaat.shop"
                    }/gift/${createdGiftToken} ✨`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>হোয়াটসঅ্যাপে বন্ধুকে লিঙ্কটি পাঠান</span>
                </a>
              </div>
            )}
            <div className="pt-2 flex flex-col gap-2.5">
              <Link
                href="/dashboard/keys"
                className="w-full py-3 bg-[#FC5C03] hover:bg-[#EC4001] text-white text-xs font-bold rounded-xl transition-colors shadow-xs"
              >
                ডিজিটাল ভল্ট দেখুন
              </Link>
              <button
                type="button"
                onClick={() => router.push("/")}
                className="w-full py-2.5 text-xs text-gray-500 hover:text-black font-semibold cursor-pointer"
              >
                হোমপেজে ফিরে যান
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CheckoutPageClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
          <div className="w-7 h-7 border-3 border-[#FC5C03] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}

