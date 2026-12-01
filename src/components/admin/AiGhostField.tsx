"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ProductContextPayload } from "@/lib/ai/product-prompts";

const MAX_GHOST_CACHE_ENTRIES = 50;
const ghostSuggestionCache = new Map<string, string>();

function formatGhostSuggestion(currentValue: string, suggestion: string): string {
  const needsSpace = currentValue.length > 0 && !/\s$/.test(currentValue) && !/^\s/.test(suggestion);
  return needsSpace ? ` ${suggestion}` : suggestion;
}

function setBoundedGhostCache(key: string, value: string): void {
  if (ghostSuggestionCache.has(key)) {
    ghostSuggestionCache.delete(key);
  } else if (ghostSuggestionCache.size >= MAX_GHOST_CACHE_ENTRIES) {
    const oldestKey = ghostSuggestionCache.keys().next().value;
    if (oldestKey !== undefined) ghostSuggestionCache.delete(oldestKey);
  }
  ghostSuggestionCache.set(key, value);
}

interface AiGhostFieldProps {
  as?: "input" | "textarea";
  field: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  context: Omit<ProductContextPayload, "field" | "currentText">;
  disabled?: boolean;
}

export function AiGhostField({
  as = "input",
  field,
  value,
  onChange,
  placeholder,
  className = "",
  context,
  disabled = false,
}: AiGhostFieldProps) {
  const [ghost, setGhost] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    if (disabled) return;
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    const trimmed = value.trim();
    if (trimmed.length < 12) {
      setGhost("");
      return;
    }

    const cacheKey = `${field}|${context.category || ""}|${context.productType || ""}|${context.title || ""}|${trimmed.slice(-180)}`;
    const cached = ghostSuggestionCache.get(cacheKey);
    if (cached) {
      ghostSuggestionCache.delete(cacheKey);
      ghostSuggestionCache.set(cacheKey, cached);
      setGhost(formatGhostSuggestion(value, cached));
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch("/api/admin/ai/assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            action: "ghost",
            context: { ...context, field, currentText: value },
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { ok?: boolean; text?: string };
        if (data.ok && data.text) {
          setBoundedGhostCache(cacheKey, data.text);
          setGhost(formatGhostSuggestion(value, data.text));
        }
      } catch {
        // Ignore aborts / silent fallback
      }
    }, 700);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [value, field, disabled, context.title, context.category, context.productType]);

  function acceptFull() {
    if (!ghost) return;
    skipNextFetchRef.current = true;
    onChange(value + ghost);
    setGhost("");
  }

  function acceptNextWord() {
    if (!ghost) return;
    const match = ghost.match(/^\s*\S+/);
    if (!match) return;
    const chunk = match[0];
    skipNextFetchRef.current = true;
    onChange(value + chunk);
    setGhost(ghost.slice(chunk.length));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (!ghost) return;
    if (e.key === "Tab") {
      e.preventDefault();
      acceptFull();
    } else if (e.key === "ArrowRight" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      acceptNextWord();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setGhost("");
    }
  }

  const handleChange = (next: string) => {
    setGhost("");
    onChange(next);
  };

  return (
    <div className="relative">
      {as === "textarea" ? (
        <textarea
          className={className}
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
        />
      ) : (
        <div className="relative">
          <input
            type="text"
            className={className}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
          />
          {ghost && (
            <div className="pointer-events-none mt-1 flex items-center justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1 text-xs text-slate-400">
              <span className="truncate italic">…{ghost}</span>
              <button
                type="button"
                onClick={acceptFull}
                className="pointer-events-auto shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-[#FC5C03] hover:text-white"
              >
                <span className="hidden sm:inline">Tab ↹</span>
                <span className="sm:hidden">Accept</span>
              </button>
            </div>
          )}
        </div>
      )}

      {as === "textarea" && ghost && (
        <div className="mt-1 flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/90 px-3 py-1.5 text-xs">
          <p className="text-slate-400 italic leading-relaxed">
            <span className="font-semibold text-slate-500 not-italic">AI suggestion: </span>
            {ghost}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={acceptFull}
              className="rounded-md bg-[#FC5C03]/10 px-2 py-0.5 text-[10px] font-bold text-[#FC5C03] hover:bg-[#FC5C03] hover:text-white"
            >
              <span className="hidden sm:inline">Tab ↹ Accept</span>
              <span className="sm:hidden">Accept</span>
            </button>
            <button
              type="button"
              onClick={() => setGhost("")}
              className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 hover:text-slate-700"
            >
              Esc
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
