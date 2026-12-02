"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";

interface LogoProps {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg" | "xl";
  showSubtitle?: boolean;
  className?: string;
}

export function Logo({
  variant = "dark",
  size = "md",
  showSubtitle = false,
  className = "",
}: LogoProps) {
  const isLight = variant === "light";

  const markSizeClasses = {
    sm: "h-6 w-auto",
    md: "h-7 w-auto",
    lg: "h-9 w-auto",
    xl: "h-12 w-auto",
  }[size];

  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 group ${className}`}>
      {/* Official AI Haat Brand Mark */}
      <div className="relative flex items-center justify-center shrink-0">
        <Image
          src="/images/favicon-mark.svg"
          alt=""
          width={910}
          height={599}
          unoptimized
          aria-hidden="true"
          className={`${markSizeClasses} transition-transform duration-300 group-hover:scale-105`}
        />
      </div>

      {/* Brand Typography */}
      <div className="flex flex-col justify-center">
        <div className="flex items-center tracking-tight font-black leading-none text-2xl sm:text-2xl select-none">
          <span className={isLight ? "text-white" : "text-[#1A1D26]"}>AI</span>
          <span className="text-[#FC5C03] ml-1">Haat</span>
        </div>
        {showSubtitle && (
          <div className="flex items-center gap-1.5 mt-0.5 select-none">
            <span className="w-3 h-[1px] bg-[#FC5C03]"></span>
            <span
              className={`text-[8.5px] font-bold tracking-widest uppercase ${
                isLight ? "text-gray-400" : "text-gray-500"
              }`}
            >
              Premium Digital
            </span>
            <span className="w-3 h-[1px] bg-[#FC5C03]"></span>
          </div>
        )}
      </div>
    </Link>
  );
}
