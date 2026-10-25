"use client";

// The store: an in-memory cache over the API, shaped for useSyncExternalStore.
//
// Every getter is synchronous and returns the SAME reference until something
// changes, which is what useSyncExternalStore requires. Writes replace objects,
// never mutate them. Server snapshot is always null — pass `() => null`.
//
//   const t = useSyncExternalStore(subscribe, today, () => null);
//
// `null` from a getter means "not loaded yet"; the getter starts the fetch.

import { api, SignedOut } from "./api";
import type { Filter, ItemDTO, TodayDTO } from "@shared/types";

type Row = ItemDTO;

let todayState: TodayDTO | null = null;
const lists = new Map<string, Row[]>(); // `${filter}|${q}` → rows
const byId = new Map<string, Row | null>(); // null = the API said 404
const inflight = new Set<string>();
const watching = new Set<string>();
let lastError: string | null = null;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function subscribe(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1 && !todayState) void loadToday(); // first subscriber hydrates
  return () => {
    listeners.delete(fn);
  };
}

/** One place for failures. A dead session goes to /join; anything else is shown. */
function fail(e: unknown) {
  if (e instanceof SignedOut) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- outside React; a hard nav also drops the cache
    window.location.assign("/join");
    return;
  }
  lastError = e instanceof Error ? e.message : String(e);
  emit();
}

// Render-time reads (lists, items) that failed. Without this, every emit re-reads
// the snapshot and refires the failed request in a tight loop while the API is down.
// refresh() — the "Try again" link — clears it.
const failed = new Set<string>();

/** Run a fetch at most once at a time per key. */
async function once(key: string, run: () => Promise<void>) {
  if (inflight.has(key) || failed.has(key)) return;
  inflight.add(key);
  try {
    await run();
    lastError = null;
  } catch (e) {
    if (key !== "today") failed.add(key); // Today is only loaded on purpose, never per render
    fail(e);
  } finally {
    inflight.delete(key);
  }
}

// --- reads --------------------------------------------------------------------

function loadToday() {
  return once("today", async () => {
    todayState = await api<TodayDTO>("/today");
    todayState.items.forEach(track);
    emit();
  });
}

export function today(): TodayDTO | null {
  return todayState;
}

const listKey = (filter: Filter, q: string) => `${filter}|${q.trim()}`;

/** Callers debounce `q` — every distinct value is a request. */
export function listItems(filter: Filter = "all", q = ""): Row[] | null {
  const key = listKey(filter, q);
  const hit = lists.get(key);
  if (hit) return hit;
  const qs = new URLSearchParams({ filter, ...(q.trim() ? { q: q.trim() } : {}) });
  void once(`list:${key}`, async () => {
    const { items } = await api<{ items: Row[] }>(`/items?${qs}`);
    lists.set(key, items);
    items.forEach(track);
    emit();
  });
  return null;
}

/** undefined = loading, null = not found. */
export function getItem(id: string): Row | null | undefined {
  if (byId.has(id)) return byId.get(id);
  if (!id.startsWith("temp-")) {
    void once(`item:${id}`, async () => {
      try {
        put(await api<Row>(`/items/${id}`));
      } catch (e) {
        if (!(e instanceof Error) || !/→ 404$/.test(e.message)) throw e;
        byId.set(id, null); // not yours, gone, or a malformed id — all a 404
        emit();
      }
    });
  }
  return undefined;
}

/** The last failed request's message, or null. Cleared by the next success. */
export function getError(): string | null {
  return lastError;
}

/** Drop every cached list and reload Today. Lists refetch when next read. */
export function refresh() {
  lists.clear();
  failed.clear();
  void loadToday();
  emit();
}

// --- the cache, written immutably ---------------------------------------------

const swap = (rows: Row[], id: string, row: Row | null) =>
  rows.some((r) => r.id === id)
    ? (rows.map((r) => (r.id === id ? row : r)).filter(Boolean) as Row[])
    : rows;

/** Replace row `id` everywhere it appears (or remove it, with null). */
function replace(id: string, row: Row | null) {
  if (row) byId.set(row.id, row);
  if (!row || row.id !== id) byId.delete(id);
  for (const [k, rows] of lists) lists.set(k, swap(rows, id, row));
  if (todayState) todayState = { ...todayState, items: swap(todayState.items, id, row) };
  emit();
}

const put = (row: Row) => {
  replace(row.id, row);
  track(row);
};

const patchLocal = (id: string, patch: Partial<Row>) => {
  const row = byId.get(id) ?? todayState?.items.find((r) => r.id === id);
  if (row) replace(id, { ...row, ...patch });
};

const busy = (r: Row) => r.status === "pending" || r.status === "reading";

/** Poll a row the worker has not finished, every 1.5s for ~20s. */
function track(row: Row) {
  if (!busy(row) || row.id.startsWith("temp-") || watching.has(row.id)) return;
  watching.add(row.id);
  let tries = 0;
  const tick = async () => {
    try {
      const fresh = await api<Row>(`/items/${row.id}`);
      replace(fresh.id, fresh);
      if (!busy(fresh)) {
        watching.delete(row.id);
        if (fresh.door === "watch" || fresh.door === "do") void loadToday(); // it may belong on Today
        return;
      }
    } catch (e) {
      if (e instanceof SignedOut) return fail(e);
    }
    if (++tries < 13) setTimeout(tick, 1500);
    else watching.delete(row.id); // still reading; a refresh() picks it up later
  };
  setTimeout(tick, 1500);
}

// --- writes -------------------------------------------------------------------

/**
 * Optimistic: a temp row in `reading` appears at the top of the unfiltered list
 * at once, is swapped for the server row, then polled until the worker is done.
 * Rule 8: on failure the temp row stays, marked failed — the input is not lost.
 */
export async function addItem(input: { text: string; note?: string }): Promise<Row> {
  const temp: Row = {
    id: `temp-${crypto.randomUUID()}`,
    kind: /https?:\/\//i.test(input.text) ? "link" : "note",
    source: "note",
    mediaType: null,
    url: null,
    thumbnail: null,
    author: null,
    caption: input.text,
    transcript: null,
    userNote: input.note ?? null,
    status: "reading",
    title: input.text.slice(0, 80),
    summary: null,
    keyPoints: null,
    links: null,
    effort: null,
    tags: null,
    door: null,
    action: null,
    dueAt: null,
    dateConfidence: null,
    dateLabel: null,
    sourceUrl: null,
    requirements: null,
    doneAt: null,
    useful: null,
    dismissedAt: null,
    demotedAt: null,
    createdAt: new Date().toISOString(),
  };
  byId.set(temp.id, temp);
  const all = listKey("all", "");
  if (lists.has(all)) lists.set(all, [temp, ...lists.get(all)!]);
  emit();

  try {
    const row = await api<Row>("/items", { method: "POST", body: JSON.stringify(input) });
    // The same URL saved twice comes back as the existing row — don't list it twice.
    for (const [k, rows] of lists) lists.set(k, rows.filter((r) => r.id !== row.id));
    put(row);
    replace(temp.id, row);
    return row;
  } catch (e) {
    patchLocal(temp.id, { status: "failed" });
    if (e instanceof SignedOut) fail(e);
    throw e;
  }
}

/** Optimistic removal from Today; the streak comes back from the server. */
async function engage(id: string, kind: "done" | "dismiss") {
  const at = new Date().toISOString();
  patchLocal(id, kind === "done" ? { doneAt: at } : { dismissedAt: at });
  if (todayState?.items.some((r) => r.id === id)) {
    todayState = {
      ...todayState,
      items: todayState.items.filter((r) => r.id !== id),
      backlog: Math.max(0, todayState.backlog - 1),
    };
    emit();
  }
  try {
    const { streak } = await api<{ streak: number }>(`/items/${id}/${kind}`, { method: "POST" });
    if (todayState) todayState = { ...todayState, streak };
    lastError = null;
    emit();
  } catch (e) {
    fail(e);
    refresh();
  }
}

export const tick = (id: string) => engage(id, "done");
export const dismiss = (id: string) => engage(id, "dismiss");

/** Thin wrapper: errors go to getError(), and the row is reloaded on failure. */
async function write(id: string, run: () => Promise<Row | void>, local?: Partial<Row>) {
  if (local) patchLocal(id, local);
  try {
    const row = await run();
    if (row) put(row);
    lastError = null;
  } catch (e) {
    fail(e);
    byId.delete(id);
    refresh();
  }
}

export const setUseful = (id: string, useful: boolean) =>
  write(id, () => api(`/items/${id}/useful`, { method: "POST", body: JSON.stringify({ useful }) }), { useful });

export const editAction = (id: string, action: string) =>
  write(id, () => api<Row>(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ action }) }), { action });

export const setNote = (id: string, userNote: string | null) =>
  write(id, () => api<Row>(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ userNote }) }), { userNote });

/** The user is a source: a date they set is a real date. Today re-ranks. */
export const setDue = (id: string, dueAt: string | null) =>
  write(id, async () => {
    const row = await api<Row>(`/items/${id}`, { method: "PATCH", body: JSON.stringify({ dueAt }) });
    void loadToday();
    return row;
  }, { dueAt });

/** "Actually, remind me" — promotes a know to a do with the user's action. */
export const remindMe = (id: string, action: string) =>
  write(id, async () => {
    const row = await api<Row>(`/items/${id}/remind`, { method: "POST", body: JSON.stringify({ action }) });
    void loadToday();
    return row;
  }, { door: "do", action, demotedAt: null });

export async function removeItem(id: string) {
  replace(id, null);
  try {
    await api(`/items/${id}`, { method: "DELETE" });
  } catch (e) {
    fail(e);
    refresh();
  }
}
