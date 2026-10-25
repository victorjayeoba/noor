"use client";

import { useState, useSyncExternalStore } from "react";
import { ItemCard } from "@/components/noor/item-card";
import { UsefulPrompt } from "@/components/noor/useful-prompt";
import { Streak } from "@/components/noor/streak";
import { Empty } from "@/components/noor/empty";
import { TodaySave } from "@/components/noor/today-save";
import { dismiss, getError, refresh, setUseful, subscribe, tick, today } from "@/lib/db";
import { daysUntil } from "@shared/date";

// Today — the home. product.md "Today", plan Task 14 row 5.
//
// The server ranks (dated first, then interests × age) and decides how many;
// this screen only renders the order it is given. The tick is the one primary
// action. "Not for me" is first-class and costs nothing. After a tick, "was it
// useful?" is asked once for that item, and can be skipped.

export default function Today() {
  const t = useSyncExternalStore(subscribe, today, () => null);
  const error = useSyncExternalStore(subscribe, getError, () => null);
  const [asking, setAsking] = useState<string | null>(null); // item id awaiting "was it useful?"

  if (!t)
    return error ? (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <p className="text-[15px] text-muted">Can&apos;t load Today right now.</p>
        <button type="button" onClick={refresh} className="text-[15px] text-paper underline underline-offset-4">
          Try again
        </button>
      </div>
    ) : (
      // Loading: the shape of the list, still. Nothing pulses — a shimmer is
      // not one of the meanings in docs/motion.md.
      <div className="mx-auto max-w-[640px] px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <h1 className="font-display text-[32px] leading-[1.05] text-paper">today</h1>
        <div className="mt-8 space-y-3" aria-busy>
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-[108px] rounded-md bg-raised" />
          ))}
        </div>
      </div>
    );

  // At most one urgent card: the soonest open deadline within two days. The
  // server already put dated items first in date order, so the first hit wins.
  const urgent = t.items.find((i) => {
    if (!i.dueAt) return false;
    const d = daysUntil(new Date(i.dueAt));
    return d >= 0 && d <= 2;
  })?.id;

  return (
    <div className="mx-auto max-w-[640px] px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-6">
      <header className="flex items-start justify-between">
        <h1 className="font-display text-[32px] leading-[1.05] text-paper">today</h1>
        <Streak count={t.streak} />
      </header>

      {error && (
        <p className="mt-4 text-[13px] text-alert">
          That didn&apos;t go through.{" "}
          <button type="button" onClick={refresh} className="underline underline-offset-4">
            Reload
          </button>
        </p>
      )}

      <div className="mt-6 space-y-3">
        {asking && (
          <UsefulPrompt
            onAnswer={(useful) => {
              void setUseful(asking, useful);
              setAsking(null);
            }}
            onSkip={() => setAsking(null)}
          />
        )}

        {t.items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            urgent={item.id === urgent}
            onTick={() => {
              void tick(item.id);
              setAsking(item.id);
            }}
            onDismiss={() => void dismiss(item.id)}
          />
        ))}
      </div>

      {t.items.length === 0 && (
        <Empty
          title="nothing owed"
          line="Everything here is done, dismissed or just worth knowing. That's the goal."
        />
      )}

      <div className="mt-8">
        <TodaySave />
      </div>
    </div>
  );
}
