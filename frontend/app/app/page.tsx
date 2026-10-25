"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createChat } from "@/lib/chat";
import { FOLD, plan } from "@/lib/plan";
import { ItemCard } from "@/components/noor/item-card";
import { Streak } from "@/components/noor/streak";
import { Empty } from "@/components/noor/empty";
import { TodaySave } from "@/components/noor/today-save";
import { dismiss, getError, refresh, subscribe, today } from "@/lib/db";
import { daysUntil } from "@shared/date";

// Today — the plan. Action points only: deadlines first, soonest first, then the
// rest by interests × age. docs/superpowers/specs/2026-10-25-action-points-design.md
//
// The server ranks; this screen groups and renders. No tick on the cards
// (owner's call, 2026-10-25): tap a card to open it and mark it done there.
// "Not for me" is first-class and costs nothing. The owl opens a chat with noor
// about that save.

export default function Today() {
  const router = useRouter();
  const t = useSyncExternalStore(subscribe, today, () => null);
  const error = useSyncExternalStore(subscribe, getError, () => null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set()); // groups opened past the fold

  /** The owl: a chat about this save. If it can't be created, open a plain chat. */
  async function askAbout(itemId: string) {
    const id = await createChat(itemId).catch(() => null);
    router.push(id ? `/app/chat/${id}` : "/app/chat");
  }

  if (!t)
    return error ? (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-8 text-center">
        <p className="text-[15px] text-muted">Can&apos;t load Up next right now.</p>
        <button type="button" onClick={refresh} className="text-[15px] text-paper underline underline-offset-4">
          Try again
        </button>
      </div>
    ) : (
      // Loading: the shape of the list, still. Nothing pulses — a shimmer is
      // not one of the meanings in docs/motion.md.
      <div className="mx-auto max-w-[640px] px-5 pt-[max(1rem,env(safe-area-inset-top))]">
        <h1 className="font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.02em] text-paper">Up next</h1>
        <div className="mt-8 space-y-3" aria-busy>
          {[0, 1, 2].map((n) => (
            <div key={n} className="h-[108px] rounded-lg bg-raised" />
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
    <div className="mx-auto max-w-[640px] px-5 pb-24">
      {/* pb-24: room so the floating + never covers the last card.
          The header is sticky: title and streak stay put while the plan scrolls
          under it. -mx-5/px-5 so its background spans the full width. */}
      <header className="sticky top-0 z-10 -mx-5 flex items-start justify-between bg-ink px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <h1 className="font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.02em] text-paper">Up next</h1>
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
        {/* The plan: deadlines, then quick wins. Grouping rules live in
            lib/plan.ts; the server's ranking order is kept within each group. */}
        {plan(t.items).map(({ key, label, rows }) => {
          // a long group folds: the first FOLD show, the rest open in place
          const open = expanded.has(key);
          const shown = open ? rows : rows.slice(0, FOLD);
          const hidden = rows.length - FOLD;
          return (
            <section key={key} className="pt-2 first:pt-0">
              <h2 className="mb-2 px-1 text-[12px] font-semibold tracking-[0.12em] text-muted">{label}</h2>
              <div className="space-y-3">
                {shown.map((item) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    urgent={item.id === urgent}
                    onDismiss={() => void dismiss(item.id)}
                    onAsk={() => void askAbout(item.id)}
                  />
                ))}
              </div>
              {hidden > 0 && (
                <button
                  type="button"
                  onClick={() => setExpanded((s) => { const n = new Set(s); if (open) n.delete(key); else n.add(key); return n; })}
                  className="mt-3 px-1 text-[14px] text-muted underline-offset-4 hover:text-paper hover:underline"
                >
                  {open ? "Show less" : `Show ${hidden} more ${label === "DEADLINES" ? (hidden === 1 ? "deadline" : "deadlines") : ""}`.trim()}
                </button>
              )}
            </section>
          );
        })}
      </div>

      {t.items.length === 0 && (
        <Empty
          title="nothing owed"
          line="Everything here is done, dismissed or just worth knowing. That's the goal."
        />
      )}

      <TodaySave />
    </div>
  );
}
