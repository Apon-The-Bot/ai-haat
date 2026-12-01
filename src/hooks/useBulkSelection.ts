"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useBulkSelection(visibleIds: string[], totalMatchingCount?: number) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const lastClickedIndexRef = useRef<number | null>(null);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
    setSelectAllMatching(false);
    lastClickedIndexRef.current = null;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (selectedIds.length > 0 || selectAllMatching)) {
        clearSelection();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIds.length, selectAllMatching, clearSelection]);

  const toggleRow = useCallback(
    (id: string, shiftKey = false) => {
      const idx = visibleIds.indexOf(id);
      setSelectAllMatching(false);

      if (shiftKey && lastClickedIndexRef.current !== null && idx !== -1) {
        const start = Math.min(lastClickedIndexRef.current, idx);
        const end = Math.max(lastClickedIndexRef.current, idx);
        const rangeIds = visibleIds.slice(start, end + 1);
        setSelectedIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
        lastClickedIndexRef.current = idx;
        return;
      }

      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      if (idx !== -1) lastClickedIndexRef.current = idx;
    },
    [visibleIds]
  );

  const isAllOnPageSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const isIndeterminate =
    visibleIds.some((id) => selectedIds.includes(id)) && !isAllOnPageSelected;

  const togglePage = useCallback(() => {
    setSelectAllMatching(false);
    if (isAllOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }, [isAllOnPageSelected, visibleIds]);

  const selectedCount =
    selectAllMatching && totalMatchingCount !== undefined
      ? totalMatchingCount
      : selectedIds.length;

  return {
    selectedIds,
    setSelectedIds,
    selectAllMatching,
    setSelectAllMatching,
    selectedCount,
    isAllOnPageSelected,
    isIndeterminate,
    toggleRow,
    togglePage,
    clearSelection,
  };
}
