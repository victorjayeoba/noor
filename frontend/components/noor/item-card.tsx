"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import ScrambleIn from "@/components/fancy/text/scramble-in";
import { daysUntil, formatDate } from "@shared/date";
import { thumbSrc } from "@/lib/api";
import type { Door, ItemDTO } from "@shared/types";
import { SourceIcon } from "./source-icon";

// One save, as a row. Today passes onTick + onDismiss; Bookmarks passes
// onRemind on know rows. No data fetching here — callbacks only.
//
// Hierarchy is carried by inversion, not size or shadow: `urgent` (the closest
// deadline) is an ink card on chalk. Everything else is a raised well. At most
// one urgent card per screen — design-system.md: one yellow element.
//
// Motion: the "reading…" line scrambles (noor is thinking), the day count is
// NumberFlow (time until it matters). Nothing else moves.

export const DOOR_LABEL: Record<Door, string> = { watch: "to watch", do: "to do", know: "saved" };
const TICK_LABEL = { watch: "watched it", do: "did it" } as const;

function closes(days: number): string {
  if (days < 0) return "closed";
  if (days === 0) return "closes today";
  if (days === 1) return "closes tomorrow";
  return "closes in";
}

export function ItemCard({
  item,
  urgent = false,
  onTick,
  onDismiss,
  onRemind,
}: {
  item: ItemDTO;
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

  const body = (
    <div className="flex items-start gap-3">
      <div className="size-14 shrink-0 overflow-hidden rounded-sm bg-ink/10">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- cookie-authed API path, not optimisable
          <img src={thumb} alt="" className="size-full object-cover" />
        ) : (
          <div className={`flex size-full items-center justify-center ${urgent ? "bg-ink/10" : "bg-ink"}`}>
            <SourceIcon source={item.source} className={`size-5 ${quiet}`} />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className={`line-clamp-2 text-[16px] leading-[1.3] ${ink}`}>{item.title}</p>

        {reading ? (
          <p className={`mt-1 text-[14px] ${quiet}`}>
            <ScrambleIn text="reading…" scrambleSpeed={50} scrambledLetterCount={8} scrambledClassName="text-muted" />
          </p>
        ) : failed ? (
          <p className="mt-1 text-[14px] text-alert">couldn&apos;t read this one</p>
        ) : (
          <>
            {item.action && (
              <p className={`mt-1 text-[15px] leading-[1.4] ${ink}`}>{item.action}</p>
            )}
            <p className={`mt-1 text-[12.5px] ${quiet}`}>{DOOR_LABEL[door]}</p>
          </>
        )}
      </div>

      {days !== null && !reading && (
        <div className="shrink-0 text-right">
          {days > 1 ? (
            <>
              <p className={`text-[11px] ${quiet}`}>{closes(days)}</p>
              <p className={`tabular text-[21px] leading-none ${ink}`}>
                <NumberFlow value={days} suffix={" days"} />
              </p>
            </>
          ) : (
            <p className={`text-[13px] font-medium ${ink}`}>{closes(days)}</p>
          )}
          <p className={`mt-0.5 text-[11px] ${quiet}`}>{formatDate(new Date(item.dueAt!))}</p>
        </div>
      )}
    </div>
  );

  const canTick = onTick && (door === "watch" || door === "do") && !reading && !failed && !item.doneAt;
  const canRemind = onRemind && door === "know" && !reading && !failed;

  return (
    <div className={`rounded-md px-4 py-3 ${urgent ? "bg-chalk" : "bg-raised"}`}>
      {temp || reading ? body : <Link href={`/app/items/${item.id}`} className="block">{body}</Link>}

      {(canTick || onDismiss || canRemind) && (
        <div className="mt-3 flex items-center gap-4">
          {canTick && (
            <button
              type="button"
              onClick={onTick}
              className={`btn-pill border text-[14px] ${urgent ? "border-ink/40 text-ink" : "border-line text-paper"}`}
            >
              <span aria-hidden className={`size-3.5 rounded-[3px] border ${urgent ? "border-ink" : "border-paper"}`} />
              {TICK_LABEL[door as "watch" | "do"]}
            </button>
          )}
          {onDismiss && !reading && (
            <button type="button" onClick={onDismiss} className={`text-[14px] ${quiet} underline-offset-4 hover:underline`}>
              not for me
            </button>
          )}
          {canRemind && (
            <button type="button" onClick={onRemind} className={`text-[14px] ${quiet} underline-offset-4 hover:underline`}>
              actually, remind me
            </button>
          )}
        </div>
      )}
    </div>
  );
}
