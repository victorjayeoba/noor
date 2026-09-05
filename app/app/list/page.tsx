"use client";

import Link from "next/link";
import { Cog6ToothIcon } from "@heroicons/react/24/outline";

import { useSyncExternalStore } from "react";
import { CardStack } from "@/components/noor/card-stack";
import { ItemCard } from "@/components/noor/item-card";
import { Empty } from "@/components/noor/empty";
import { listItems, subscribe, updateItem, type Item } from "@/lib/db";

// List — everything still wanting something from you. docs/screens.md.
//
// Calendar and List used to be separate tabs. They only differed by whether a
// date was known, which is a property of the item, not a place it lives. So:
// one screen, dated things stacked on top in date order, undated below.
//
// The undated half exists to DRAIN. A list nobody is chasing is a graveyard,
// which is the thing Noor exists to prevent — so every undated row carries one
// question, "when?", and answering it moves the item up into the stack.

function useItems(): Item[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(listItems()),
    () => "[]"
  );
  return JSON.parse(raw) as Item[];
}

export default function ListPage() {
  const items = useItems().filter((i) => i.status === "ready");

  const dated = items
    .filter((i) => i.dueAt)
    .sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? ""));

  const undated = items.filter((i) => !i.dueAt && i.door === "list");

  function setDate(id: string, value: string) {
    if (!value) return;
    const at = new Date(`${value}T09:00:00`);
    updateItem(id, {
      dueAt: at.toISOString(),
      door: "calendar",
      dateLabel: "you set this",
    });
  }

  return (
    <div className="flex min-h-full flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-[28px] font-semibold text-paper">List</h1>
        <Link href="/app/settings" aria-label="Settings" className="p-1">
          <Cog6ToothIcon className="size-6 text-muted" />
        </Link>
      </header>

      {dated.length === 0 && undated.length === 0 ? (
        <Empty
          title="All clear."
          line="Nothing has a date coming up and nothing is waiting on you. Send me something and I'll keep it."
          action={{ label: "Save something", href: "/app" }}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <section className="mt-6">
            <h2 className="mb-3 text-[12px] font-semibold tracking-[0.12em] text-muted">
              COMING UP
            </h2>
            {dated.length > 0 ? (
              <CardStack items={dated} />
            ) : (
              <p className="rounded-md border border-dashed border-line px-4 py-5 text-center text-[14px] leading-[1.5] text-muted">
                Nothing has a date yet.
                <br />
                Give one below a date and it lands here.
              </p>
            )}
          </section>

          <section className="mt-10 flex min-h-0 flex-1 flex-col pb-8">
              <h2 className="mb-1 text-[12px] font-semibold tracking-[0.12em] text-muted">
                NEEDS A DATE
              </h2>
              {undated.length > 0 && (
                <p className="mb-4 text-[14px] text-muted">
                  I can&apos;t remind you about these until they have one.
                </p>
              )}

              <div className="flex flex-1 flex-col space-y-2.5">
                {undated.length === 0 && (
                  <p className="flex flex-1 items-center justify-center rounded-md border border-dashed border-line px-6 text-center text-[14px] leading-[1.5] text-muted">
                    Nothing waiting.
                    <br />
                    Everything you&apos;ve saved has a date on it.
                  </p>
                )}
                {undated.map((i) => (
                  <div key={i.id}>
                    <ItemCard item={i} />
                    <label className="mt-1.5 flex items-center gap-2 pl-1 text-[13px] text-muted">
                      When?
                      {/* native date input — rung 4. a picker library buys
                          nothing here and costs a dependency */}
                      <input
                        type="date"
                        onChange={(e) => setDate(i.id, e.target.value)}
                        className="rounded-sm bg-raised px-2 py-1 text-paper [color-scheme:dark]"
                      />
                    </label>
                  </div>
                ))}
              </div>
          </section>
        </div>
      )}
    </div>
  );
}
