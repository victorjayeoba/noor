"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import ScrambleIn from "@/components/fancy/text/scramble-in";
import { daysUntil } from "@/lib/date";
import type { Item } from "@/lib/db";
import { SourceIcon } from "./source-icon";

// One card, used by every tab. docs/screens.md.
//
// Hierarchy is carried by inversion, not by size or shadow: the thing that
// matters most today is an ink card on the gold field. Everything else is a
// well. That keeps one visual weight in reserve instead of spending it on
// borders nobody reads.

const DOOR_LABEL = {
  calendar: "On the calendar",
  list: "On your list",
  memory: "In your memory",
} as const;

function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

export function ItemCard({ item, urgent = false }: { item: Item; urgent?: boolean }) {
  const days = item.dueAt ? daysUntil(new Date(item.dueAt)) : null;

  // Still being read: no door yet, nothing to file it under.
  if (item.status === "reading") {
    return (
      <div className="rounded-md bg-raised px-4 py-3">
        <p className="text-[16px] text-paper">
          <ScrambleIn
            text={item.kind === "screenshot" ? "Looking…" : "Reading…"}
            scrambleSpeed={45}
            scrambledLetterCount={3}
            scrambledClassName="text-muted"
          />
        </p>
      </div>
    );
  }

  const failed = item.status === "failed";

  return (
    <Link
      href={`/app/i/${item.id}`}
      className={`block rounded-md px-4 py-3 transition-transform duration-[120ms] ease-[var(--ease-noor)] active:scale-[0.99] ${
        urgent ? "bg-citron" : "bg-raised"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <SourceIcon
          source={item.source}
          className={`mt-[3px] size-4 shrink-0 ${
            urgent ? "text-ink/70" : "text-muted"
          }`}
        />

        <div className="min-w-0 flex-1">
          <p
            className={`text-[16px] leading-[1.3] ${
              urgent ? "text-ink" : "text-paper"
            } ${failed ? "line-through decoration-1" : ""}`}
          >
            {item.title}
          </p>

          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-[12.5px] ${
                urgent ? "text-ink/65" : "text-muted"
              }`}
            >
              {failed
                ? "Couldn't read this one"
                : item.door
                  ? DOOR_LABEL[item.door]
                  : ""}
            </span>
            {!failed && (
              <span
                className={`text-[12.5px] ${
                  urgent ? "text-ink/45" : "text-muted/70"
                }`}
              >
                · {ago(item.createdAt)}
              </span>
            )}
          </div>
        </div>

        {days !== null && (
          <div className="shrink-0 text-right">
            <p
              className={`tabular text-[21px] leading-none ${
                urgent ? "text-ink" : "text-paper"
              }`}
            >
              <NumberFlow value={days} />
            </p>
            <p
              className={`mt-0.5 text-[10px] tracking-[0.06em] ${
                urgent ? "text-ink/60" : "text-muted"
              }`}
            >
              {days === 1 ? "DAY" : "DAYS"}
            </p>
          </div>
        )}
      </div>
    </Link>
  );
}
