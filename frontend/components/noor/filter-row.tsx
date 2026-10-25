"use client";

import type { Filter } from "@shared/types";

// Bookmarks' one row of filters. Deadlines are a filter, not a tab — product.md.
// Active is paper and weighted; the rest are muted. No motion.

const FILTERS: [Filter, string][] = [
  ["all", "all"],
  ["deadlines", "deadlines"],
  ["do", "to do"], // "to watch" retired 2026-10-25: a video is a to-do or a saved
  ["know", "saved"],
];

export function FilterRow({ value, onChange }: { value: Filter; onChange: (f: Filter) => void }) {
  return (
    <div className="-mx-4 flex gap-5 overflow-x-auto px-4 text-[14px]">
      {FILTERS.map(([f, label]) => (
        <button
          key={f}
          type="button"
          aria-pressed={value === f}
          onClick={() => onChange(f)}
          className={`shrink-0 py-2 ${value === f ? "font-semibold text-paper" : "text-muted"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
