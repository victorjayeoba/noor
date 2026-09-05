"use client";

import { Globe, FileText, CalendarSearch, Search, Image } from "lucide-react";
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
} from "@/components/ai-elements/chain-of-thought";
import type { Stage } from "@/lib/db";

// What Noor shows while it works.
//
// Collapsed by default: one live line saying what is happening right now. The
// breakdown is there if you want it, not shoved at you — most of the time you
// only care that it is working and roughly on what.
//
// The header is NOT static. It carries the step in flight and its detail, so
// the collapsed state is genuinely informative rather than a label with a
// spinner next to it.
//
// Icons are lucide here because ChainOfThoughtStep's `icon` prop is typed to
// LucideIcon. Heroicons remains the icon set everywhere else in the product.

const ICONS: Record<string, typeof Globe> = {
  "Fetching the page": Globe,
  "Getting the transcript": FileText,
  "Looking at the image": Image,
  "Reading what you wrote": FileText,
  "Pulling out the meaning": FileText,
  "Looking for a date": CalendarSearch,
  "Searching what you've saved": Search,
};

export function Working({
  stages,
  current,
}: {
  stages: Stage[];
  /** index of the step in flight; everything before it has completed */
  current: number;
}) {
  const now = stages[current];

  return (
    <ChainOfThought className="w-full">
      <ChainOfThoughtHeader>
        <span className="text-paper">{now?.label}</span>
        {now?.detail && (
          <span className="ml-2 truncate text-muted">{now.detail}</span>
        )}
      </ChainOfThoughtHeader>

      <ChainOfThoughtContent>
        {stages.map((s, i) => (
          <ChainOfThoughtStep
            key={s.label}
            icon={ICONS[s.label] ?? Search}
            label={s.label}
            description={s.detail}
            status={i < current ? "complete" : i === current ? "active" : "pending"}
          />
        ))}
      </ChainOfThoughtContent>
    </ChainOfThought>
  );
}
