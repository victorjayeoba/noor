"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { CheckIcon } from "@heroicons/react/24/outline";
import ScrambleIn from "@/components/fancy/text/scramble-in";
import { daysUntil } from "@shared/date";
import { thumbSrc } from "@/lib/api";
import type { Door, ItemDTO } from "@shared/types";
import { SourceIcon } from "./source-icon";
import { Owl } from "./owl";

// One save, as a row. Today passes onTick + onDismiss; Bookmarks passes
// onRemind on know rows. No data fetching here — callbacks only.
//
// Hierarchy is carried by inversion, not size or shadow: `urgent` (the closest
// deadline) is an ink card on chalk. Everything else is a raised well. At most
// one urgent card per screen — design-system.md: one chalk fill.
//
// The tick is a round check on the left (Reminders-style): one tap does the
// card's primary action. It sits OUTSIDE the link to the item page — a button
// inside a link is invalid and steals taps. "not for me" is a quiet text link.
//
// Motion: the "reading…" line scrambles (noor is thinking), the day count is
// NumberFlow (time until it matters). Nothing else moves.

// watch is retired: an old watch row reads as a to-do until it is re-read.
export const DOOR_LABEL: Record<Door, string> = { watch: "to do", do: "to do", know: "saved" };
const TICK_LABEL = { watch: "done", do: "done" } as const;
const PLATFORM = { instagram: 1, tiktok: 1, youtube: 1, x: 1 } as const;

// The line under the calendar tile. Days > 1 is a NumberFlow count instead.
function soon(days: number): string {
  if (days < 0) return "closed";
  if (days === 0) return "today";
  return "tomorrow";
}

export function ItemCard({
  item,
  urgent = false,
  onTick,
  onDismiss,
  onRemind,
  onAsk,
}: {
  item: ItemDTO;
  /** shows the owl: open a chat with noor about this save */
  onAsk?: () => void;
  /** the closest deadline on screen — inverts to chalk. One per screen. */
  urgent?: boolean;
  /** shows the tick (the primary action) on watch/do rows */
  onTick?: () => void;
  /** shows "not for me" */
  onDismiss?: () => void;
  /** shows "actually, remind me" on know rows */
  onRemind?: () => void;
}) {
  const door: Door = item.door ?? "know"; // null = degraded read
  const reading = item.status === "pending" || item.status === "reading";
  const failed = item.status === "failed";
  const temp = item.id.startsWith("temp-");
  const days = item.dueAt ? daysUntil(new Date(item.dueAt)) : null;
  const thumb = thumbSrc(item.thumbnail);

  const ink = urgent ? "text-ink" : "text-paper";
  const quiet = urgent ? "text-ink/65" : "text-muted";

  // Fixed shape, whatever the AI wrote: title 1 line, action 1 line, meta row.
  // The cover and the calendar tile are both 44px — the height of those two
  // lines — so no card is ever taller than another. Full text lives on the
  // item page.
  const body = (
    <div className="flex items-center gap-3">
      {/* Only a real cover earns a square. An icon in a grey box reads as a
          broken image, so without a cover there is no square at all. */}
      {thumb && (
        <div className="size-11 shrink-0 overflow-hidden rounded-sm bg-ink/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- cookie-authed API path, not optimisable */}
          <img src={thumb} alt="" className="size-full object-cover" />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className={`truncate text-[16px] leading-[22px] ${ink}`}>{item.title}</p>
        {reading ? (
          <p className={`text-[14px] leading-[20px] ${quiet}`}>
            <ScrambleIn text="reading…" scrambleSpeed={50} scrambledLetterCount={8} scrambledClassName="text-muted" />
          </p>
        ) : failed ? (
          <p className="truncate text-[14px] leading-[20px] text-alert">couldn&apos;t read this one</p>
        ) : (
          <p className={`truncate text-[14px] leading-[20px] ${urgent ? "text-ink/75" : "text-paper/75"}`}>
            {item.action ?? item.summary ?? " "}
          </p>
        )}
      </div>

      {days !== null && !reading && (
        // A calendar page: month strip on top, the day underneath.
        // suppressHydrationWarning: month and day are local time, which can
        // differ between the server and the phone near midnight.
        <div
          className={`flex h-11 w-11 shrink-0 flex-col overflow-hidden rounded-md text-center ${urgent ? "bg-ink/[0.06]" : "bg-ink"}`}
        >
          <p
            suppressHydrationWarning
            className={`text-[9.5px] font-semibold leading-[15px] tracking-[0.08em] ${urgent ? "bg-ink text-chalk" : "bg-line text-paper"}`}
          >
            {new Date(item.dueAt!).toLocaleString("en", { month: "short" }).toUpperCase()}
          </p>
          <p
            suppressHydrationWarning
            className={`tabular flex flex-1 items-center justify-center text-[19px] font-semibold leading-none ${ink}`}
          >
            {new Date(item.dueAt!).getDate()}
          </p>
        </div>
      )}
    </div>
  );

  const canTick = onTick && (door === "watch" || door === "do") && !reading && !failed && !item.doneAt;
  const canRemind = onRemind && door === "know" && !reading && !failed;

  const done = Boolean(item.doneAt) && (door === "watch" || door === "do");
  const showCheck = canTick || (onTick && done);
  const ring = urgent ? "border-ink/45" : "border-paper/55";

  return (
    <div className={`flex gap-3 rounded-lg px-4 py-3.5 ${urgent ? "bg-chalk" : "bg-raised"}`}>
      {showCheck && (
        // 44px hit area around a 24px circle — the target, not the drawing, is what a thumb needs
        <button
          type="button"
          onClick={canTick ? onTick : undefined}
          disabled={!canTick}
          aria-label={done ? "done" : `${TICK_LABEL[door as "watch" | "do"]}: ${item.title}`}
          // centred on the 44px content row: -mx-2.5 keeps the hit area without widening the card
          className="-mx-2.5 flex size-11 shrink-0 items-center justify-center self-start"
        >
          <span
            className={`flex size-6 items-center justify-center rounded-full border-[1.5px] ${
              done ? (urgent ? "border-ink bg-ink text-chalk" : "border-paper bg-paper text-ink") : ring
            }`}
          >
            {done && <CheckIcon aria-hidden className="size-3.5" strokeWidth={3} />}
          </span>
        </button>
      )}

      <div className="min-w-0 flex-1">
        {temp || reading ? body : <Link href={`/app/items/${item.id}`} className="block">{body}</Link>}

        {/* the meta row: always one line. Outside the link, so its buttons
            are not nested inside an anchor. */}
        <div className={`mt-2 flex h-5 items-center gap-1.5 text-[12.5px] ${quiet}`}>
          {/* where it came from: platforms only — a note needs no badge */}
          {item.source in PLATFORM && <SourceIcon source={item.source} className="size-3.5 shrink-0" />}
          <span className="truncate">{DOOR_LABEL[door]}</span>
          {days !== null && !reading && (
            <>
              <span aria-hidden>·</span>
              <span className={`whitespace-nowrap ${days <= 1 ? `font-medium ${ink}` : ""}`}>
                {days > 1 ? <NumberFlow value={days} prefix="in " suffix=" days" /> : soon(days)}
              </span>
            </>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-3">
            {onAsk && !reading && (
              // 32px tap area around a 16px owl
              <button
                type="button"
                onClick={onAsk}
                aria-label={`Ask noor about ${item.title}`}
                className="-m-2 flex size-8 items-center justify-center opacity-80 hover:opacity-100"
              >
                <Owl className="h-4 w-auto" />
              </button>
            )}
            {onDismiss && !reading && (
              <button type="button" onClick={onDismiss} className="underline-offset-4 hover:underline">
                not for me
              </button>
            )}
            {canRemind && (
              <button type="button" onClick={onRemind} className="underline-offset-4 hover:underline">
                actually, remind me
              </button>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
