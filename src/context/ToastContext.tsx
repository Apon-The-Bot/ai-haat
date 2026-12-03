"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "@/components/animated-icons/lucide";

export type ToastType = "success" | "error" | "info";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = "success") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Stacked notifications: newest in front, older ones tucked behind it.
          Phones: top of the screen, clear of the tab bar. md+: bottom-right. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top,0px))] z-[70] md:inset-x-auto md:top-auto md:bottom-6 md:right-6 md:w-[360px]"
      >
        {(() => {
          const ordered = toasts.slice(-3).reverse();
          const newest = ordered[0];
          return (
            <div className="relative pb-3">
              {ordered.map((toast, depth) => {
                const isFront = depth === 0;
                const styleBehind = isFront
                  ? undefined
                  : {
                      transform: `translateY(${depth * 8}px) scale(${1 - depth * 0.05})`,
                      opacity: depth === 1 ? 0.75 : 0.5,
                      zIndex: 10 - depth,
                    };
                return (
                  <div
                    key={toast.id}
                    style={styleBehind}
                    className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border bg-white px-3.5 py-3 text-[13px] font-medium leading-snug shadow-[0_10px_28px_-10px_rgba(26,29,38,0.3)] transition-all duration-300 ${
                      isFront ? "relative z-20 animate-in fade-in slide-in-from-top-3" : "absolute inset-x-0 top-0"
                    } ${
                      toast.type === "success"
                        ? "border-[#FC5C03]/25 text-[#1A1D26]"
                        : toast.type === "error"
                        ? "border-red-200 text-red-700"
                        : "border-[#E8E8EE] text-[#1A1D26]"
                    }`}
                  >
                    {toast.type === "success" && <CheckCircle2 className="mt-px h-[18px] w-[18px] shrink-0 text-[#FC5C03]" />}
                    {toast.type === "error" && <AlertCircle className="mt-px h-[18px] w-[18px] shrink-0 text-red-500" />}
                    {toast.type === "info" && <Info className="mt-px h-[18px] w-[18px] shrink-0 text-[#4B5563]" />}
                    <span className="min-w-0 flex-1 line-clamp-2">{toast.message}</span>
                    {isFront && (
                      <button
                        type="button"
                        onClick={() => removeToast(toast.id)}
                        aria-label="Dismiss notification"
                        className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#9CA3AF] hover:text-[#4B5563]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
              {newest && toasts.length > 1 && (
                <span className="absolute -bottom-0.5 right-3 rounded-full bg-[#1A1D26] px-2 py-0.5 text-[10px] font-bold text-white">
                  {toasts.length}
                </span>
              )}
            </div>
          );
        })()}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
