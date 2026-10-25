"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { ItemCard } from "@/components/noor/item-card";
import { FilterRow } from "@/components/noor/filter-row";
import { Empty } from "@/components/noor/empty";
import { getError, listItems, refresh, remindMe, subscribe } from "@/lib/db";
import type { Filter } from "@shared/types";

// Bookmarks — everything saved. docs/screens.md §Bookmarks, product.md "Screens".
// The primary action is search; everything else on a row is a text link.
// Every know row carries "actually, remind me" — the only way a wrong know
// (silent, permanent) ever gets caught. product.md.
//
// No motion of its own: ItemCard owns the only two meanings that apply.

function useRows(filter: Filter, q: string) {
  return useSyncExternalStore(
    subscribe,
    () => listItems(filter, q), // lib/db stops re-fetching a failed key until refresh()
    () => null
  );
}

function Remind({ onSave, onCancel }: { onSave: (action: string) => void; onCancel: () => void }) {
  const [action, setAction] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (action.trim()) onSave(action.trim());
      }}
      className="mt-1 rounded-lg bg-raised px-4 py-3"
    >
      <label className="block text-[13px] text-muted" htmlFor="remind-action">
        What should you do with it?
      </label>
      <input
        id="remind-action"
        autoFocus
        value={action}
        onChange={(e) => setAction(e.target.value)}
        placeholder="e.g. Cook this on Sunday"
        maxLength={200}
        className="mt-2 w-full rounded-md bg-ink px-3 py-2 text-[15px] text-paper outline-none placeholder:text-muted focus:ring-1 focus:ring-line"
      />
      <div className="mt-3 flex items-center gap-4 text-[14px]">
        <button type="submit" disabled={!action.trim()} className="text-paper underline-offset-4 hover:underline disabled:text-muted">
          Remind me
        </button>
        <button type="button" onClick={onCancel} className="text-muted underline-offset-4 hover:underline">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Bookmarks() {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [dq, setDq] = useState(""); // debounced — every distinct value is a request
  const [reminding, setReminding] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDq(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const rows = useRows(filter, dq);
  const error = useSyncExternalStore(subscribe, getError, () => null);

  function retry() {
    refresh();
  }

  let body: React.ReactNode;
  if (rows === null && error) {
    body = (
      <div className="flex min-h-[40svh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-[15px] text-muted">Can&apos;t reach Noor right now.</p>
        <button type="button" onClick={retry} className="text-[15px] text-paper underline underline-offset-4">
          Try again
        </button>
      </div>
    );
  } else if (rows === null) {
    // Loading: static wells the shape of rows. No shimmer — loading is not a meaning.
    body = (
      <div aria-busy className="mt-4 space-y-2.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[80px] rounded-lg bg-raised" />
        ))}
      </div>
    );
  } else if (rows.length === 0) {
    body = dq ? (
      <Empty title="No match." line={`Nothing you've saved mentions “${dq}”.`} />
    ) : filter !== "all" ? (
      <Empty title="Nothing here." line="Nothing saved fits this filter yet." />
    ) : (
      <Empty title="Nothing saved yet." line="Share a post to Noor and it lands here." />
    );
  } else {
    body = (
      <div className="mt-4 space-y-2.5">
        {rows.map((item) => (
          <div key={item.id}>
            <ItemCard
              item={item}
              onRemind={reminding === item.id ? undefined : () => setReminding(item.id)}
            />
            {reminding === item.id && (
              <Remind
                onCancel={() => setReminding(null)}
                onSave={(action) => {
                  setReminding(null);
                  void remindMe(item.id, action);
                }}
              />
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[640px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.02em] text-paper">Bookmarks</h1>

      <div className="mt-4 flex items-center gap-2 rounded-full bg-raised px-4 py-2.5">
        <MagnifyingGlassIcon className="size-5 shrink-0 text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search what you've saved"
          aria-label="Search what you've saved"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-paper outline-none placeholder:text-muted"
        />
      </div>

      <div className="mt-3">
        <FilterRow
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setReminding(null);
          }}
        />
      </div>

      {body}

      <div className="h-10" />
    </div>
  );
}
