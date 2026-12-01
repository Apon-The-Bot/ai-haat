"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

interface UserVerificationBadgeProps {
  isVerified: boolean;
  isCurrentUser?: boolean;
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

const ROSETTE_PATH =
  "M12 2L14.6 4.1L17.9 3.8L19.1 6.9L21.9 8.7L21.1 11.9L22.5 14.9L20.1 17.2L19.9 20.5L16.7 21.1L14.4 23.5L11.4 22.1L8.2 23.1L6.3 20.4L3.1 19.7L3.4 16.4L1.3 13.8L3.2 11.1L2.7 7.8L5.7 6.5L7.1 3.5L10.4 4.1L12 2Z";
const CHECK_PATH = "M8.5 12.5L10.8 14.8L15.8 9.8";

export function UserVerificationBadge({
  isVerified,
  isCurrentUser = false,
  size = "sm",
  showLabel = false,
  className = "",
}: UserVerificationBadgeProps) {
  const prevVerifiedRef = useRef(isVerified);
  const [justUnlocked, setJustUnlocked] = useState(false);

  useEffect(() => {
    if (!prevVerifiedRef.current && isVerified) {
      setJustUnlocked(true);
      const timer = setTimeout(() => setJustUnlocked(false), 950);
      prevVerifiedRef.current = isVerified;
      return () => clearTimeout(timer);
    }
    prevVerifiedRef.current = isVerified;
  }, [isVerified]);

  const dimensions = size === "md" ? "w-5 h-5" : "w-4 h-4";
  const interactive = isCurrentUser && !isVerified;

  const tooltip = isVerified
    ? isCurrentUser
      ? "Verified AI Haat Member"
      : "Verified Buyer"
    : isCurrentUser
    ? "Unverified Profile • Click to complete 3 quick steps & unlock your Orange Badge"
    : "Unverified Profile";

  const svg = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`${dimensions} shrink-0 transition-transform duration-300 ${
        justUnlocked ? "scale-125 animate-pulse" : ""
      } ${interactive ? "transition-all duration-200 group-hover:scale-105" : ""}`}
    >
      {isVerified ? (
        <>
          <path d={ROSETTE_PATH} fill="#F97316" stroke="#EA580C" strokeWidth="0.5" />
          <path
            d={CHECK_PATH}
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <path
            d={ROSETTE_PATH}
            fill="#F4F4F5"
            stroke="#27272A"
            strokeWidth="1.75"
            className={interactive ? "transition-colors duration-200 group-hover:stroke-[#111827]" : ""}
          />
          <path
            d={CHECK_PATH}
            stroke="#27272A"
            strokeOpacity="0.45"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={
              interactive
                ? "transition-all duration-200 group-hover:stroke-[#111827] group-hover:[stroke-opacity:0.85]"
                : ""
            }
          />
        </>
      )}
    </svg>
  );

  const labelEl = showLabel ? (
    <span
      className={`text-[10px] font-bold ${
        isVerified
          ? "text-[#EA580C]"
          : interactive
          ? "text-zinc-700 group-hover:text-zinc-900"
          : "text-zinc-500"
      }`}
    >
      {isVerified ? "Verified" : "Unverified"}
    </span>
  ) : null;

  if (interactive) {
    return (
      <Link
        href="/dashboard/settings#verification-stepper"
        title={tooltip}
        aria-label={tooltip}
        onClick={(e) => e.stopPropagation()}
        className={`group inline-flex items-center gap-1 shrink-0 cursor-pointer align-middle focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-full ${
          showLabel
            ? "rounded-full border border-zinc-300 bg-zinc-100 px-2 py-0.5 hover:border-zinc-400"
            : ""
        } ${className}`}
      >
        {svg}
        {labelEl}
      </Link>
    );
  }

  return (
    <span
      title={tooltip}
      aria-label={tooltip}
      className={`inline-flex items-center gap-1 shrink-0 cursor-default align-middle ${
        showLabel
          ? isVerified
            ? "rounded-full border border-orange-200 bg-[#FFF2E8] px-2 py-0.5"
            : "rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5"
          : ""
      } ${className}`}
    >
      {svg}
      {labelEl}
    </span>
  );
}
