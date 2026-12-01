"use client";

import React, { useEffect, useRef } from "react";

export function BulkHeaderCheckbox({
  checked,
  indeterminate,
  onChange,
  ariaLabel = "Select all visible rows",
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={ariaLabel}
      checked={checked}
      onChange={onChange}
      className="h-4 w-4 rounded border-slate-300 accent-[#FC5C03] cursor-pointer"
    />
  );
}
