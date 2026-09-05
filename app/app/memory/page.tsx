"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Cog6ToothIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { ItemCard } from "@/components/noor/item-card";
import { Empty } from "@/components/noor/empty";
import { listItems, subscribe, type Item } from "@/lib/db";

// Memory — everything you have kept. docs/screens.md.
//
// Grouped, not a flat feed. A single reverse-chronological list stops being
// navigable at about forty items, and recall works by narrowing: you remember
// roughly WHEN, or roughly WHAT KIND. So both groupings exist and you pick.
//
// Search here is deliberately plain. Asking a question belongs in Chat, where
// Noor answers it; this box just filters the shelf you are looking at.

type Grouping = "when" | "kind";

function useItems(): Item[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(listItems()),
    () => "[]"
  );
  return JSON.parse(raw) as Item[];
}

function whenGroup(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "TODAY";
  if (days < 7) return "THIS WEEK";
  if (days < 30) return "THIS MONTH";
  return "EARLIER";
}

const KIND_LABEL: Record<string, string> = {
  youtube: "VIDEOS",
  tiktok: "VIDEOS",
  instagram: "POSTS",
  x: "POSTS",
  facebook: "POSTS",
  image: "SCREENSHOTS",
  note: "YOUR OWN NOTES",
  web: "ARTICLES",
};

export default function MemoryPage() {
  const items = useItems().filter((i) => i.status === "ready");
  const [grouping, setGrouping] = useState<Grouping>("when");
  const [q, setQ] = useState("");

  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const shown = needle
      ? items.filter((i) =>
          [i.title, i.summary, i.userNote]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(needle)
        )
      : items;

    const map = new Map<string, Item[]>();
    for (const i of shown) {
      const key =
        grouping === "when"
          ? whenGroup(i.createdAt)
          : (KIND_LABEL[i.source] ?? "OTHER");
      map.set(key, [...(map.get(key) ?? []), i]);
    }

    // fixed order, so groups do not reshuffle as items arrive
    const order =
      grouping === "when"
        ? ["TODAY", "THIS WEEK", "THIS MONTH", "EARLIER"]
        : ["VIDEOS", "POSTS", "ARTICLES", "SCREENSHOTS", "YOUR OWN NOTES", "OTHER"];

    return order
      .filter((k) => map.has(k))
      .map((k) => [k, map.get(k)!] as const);
  }, [items, grouping, q]);

  return (
    <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-[28px] font-semibold text-paper">Memory</h1>
        <Link href="/app/settings" aria-label="Settings" className="p-1">
          <Cog6ToothIcon className="size-6 text-muted" />
        </Link>
      </header>

      <div className="mt-4 flex items-center gap-2 rounded-full bg-raised px-4 py-2.5">
        <MagnifyingGlassIcon className="size-5 shrink-0 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter what you've saved"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-paper outline-none placeholder:text-muted"
        />
      </div>

      <div className="mt-4 flex gap-2">
        {(["when", "kind"] as const).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGrouping(g)}
            className={`rounded-full px-4 py-1.5 text-[14px] transition-colors ${
              grouping === g ? "bg-citron text-ink" : "bg-raised text-muted"
            }`}
          >
            {g === "when" ? "By when" : "By kind"}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <Empty
          title={q ? "No match." : "Nothing kept yet."}
          line={
            q
              ? `Nothing you've saved mentions "${q}". Try fewer words.`
              : "Every link, note and screenshot you send lands here, grouped so you can find it again."
          }
          action={q ? undefined : { label: "Save something", href: "/app" }}
        />
      ) : (
        groups.map(([label, group]) => (
          <section key={label} className="mt-8">
            <h2 className="mb-3 flex items-baseline gap-2 text-[12px] font-semibold tracking-[0.12em] text-muted">
              {label}
              <span className="text-muted/60">{group.length}</span>
            </h2>
            <div className="space-y-2.5">
              {group.map((i) => (
                <ItemCard key={i.id} item={i} />
              ))}
            </div>
          </section>
        ))
      )}

      <div className="h-10" />
    </div>
  );
}
