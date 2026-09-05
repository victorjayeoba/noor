"use client";

// The store seam — docs/trd.md §11.
//
// M0: localStorage plus a subscription, so screens re-render on change. M1: the
// body of each function becomes a Drizzle query against Neon. The shape here is
// deliberately the shape of the `items` table in docs/trd.md §3.

import { extract, type Destination } from "./extract";

export type Door = Destination;
export type Kind = "link" | "note" | "screenshot";
export type Status = "reading" | "ready" | "failed";

export type Item = {
  id: string;
  kind: Kind;
  /** youtube | tiktok | instagram | x | web | image | note */
  source: string;
  url?: string;
  imageUrl?: string;
  status: Status;
  title: string;
  summary?: string;
  door?: Door;
  /** ISO — timestamptz in Postgres */
  dueAt?: string;
  dateLabel?: string;
  nextAction?: string;
  userNote?: string;
  createdAt: string;
};

const KEY = "noor.items.v1";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function read(): Item[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Item[];
    const seeded = seed();
    window.localStorage.setItem(KEY, JSON.stringify(seeded));
    return seeded;
  } catch {
    // private mode, blocked storage — the app still has to run
    return seed();
  }
}

function write(items: Item[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
  emit();
}

export function listItems(): Item[] {
  return read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getItem(id: string): Item | undefined {
  return read().find((i) => i.id === id);
}

export function updateItem(id: string, patch: Partial<Item>) {
  write(read().map((i) => (i.id === id ? { ...i, ...patch } : i)));
}

export function removeItem(id: string) {
  write(read().filter((i) => i.id !== id));
}

/** Detect the source from what was pasted. Hostname first, then fall back. */
function detect(text: string): { kind: Kind; source: string; url?: string } {
  const m = text.trim().match(/^https?:\/\/\S+$/i);
  if (!m) return { kind: "note", source: "note" };
  const url = m[0];
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    const source =
      /youtube|youtu\.be/.test(h) ? "youtube"
      : /tiktok/.test(h) ? "tiktok"
      : /instagram/.test(h) ? "instagram"
      : /(^|\.)x\.com|twitter/.test(h) ? "x"
      : "web";
    return { kind: "link", source, url };
  } catch {
    return { kind: "link", source: "web", url };
  }
}

/**
 * Rule 8: the row is written before anything else runs. It lands as `reading`
 * with no door, then resolves — which is the moment the user watches it filed.
 */
export function addItem(input: { text?: string; imageUrl?: string; note?: string }): Item {
  const text = (input.text ?? "").trim();
  const base = input.imageUrl
    ? { kind: "screenshot" as Kind, source: "image", url: undefined }
    : detect(text);

  const item: Item = {
    id: crypto.randomUUID(),
    ...base,
    imageUrl: input.imageUrl,
    status: "reading",
    title: base.kind === "note" ? text : (base.url ?? "Screenshot"),
    userNote: input.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };

  write([item, ...read()]);
  return item;
}

/** One named step of the pipeline. `detail` arrives when the step completes. */
export type Stage = { label: string; detail?: string };

/**
 * The real steps of ingestion — docs/trd.md §6-7 — not decoration. M1 emits
 * these from `after()` as each one actually completes.
 *
 * Two rules. The label says what is being done; the DETAIL says what it was
 * done to, and only appears once that step has really finished. A step that
 * claims "Fetching the page" without naming the page is a progress bar wearing
 * a sentence. And never add a step the pipeline does not truly perform.
 */
export function stagesFor(item: Item): Stage[] {
  const first =
    item.kind === "screenshot" ? "Looking at the image"
    : item.source === "youtube" ? "Getting the transcript"
    : item.kind === "link" ? "Fetching the page"
    : "Reading what you wrote";
  const labels = [first, "Pulling out the meaning", "Looking for a date"];
  return labels
    .filter((l, i, a) => a.indexOf(l) === i)
    .map((label) => ({ label }));
}

function sourceDetail(item: Item): string {
  if (item.kind === "screenshot") return "Image from your device";
  if (item.url) {
    try {
      return new URL(item.url).hostname.replace(/^www\./, "");
    } catch {
      return item.url;
    }
  }
  const words = item.title.trim().split(/\s+/).length;
  return `${words} ${words === 1 ? "word" : "words"}`;
}

/**
 * Stands in for the ingest + extraction round trip. M1 replaces this with the
 * `after()` call in /api/items; the progress contract — named steps, details
 * filling in as each completes — is identical, so nothing downstream changes.
 */
export function resolveItem(
  id: string,
  delay = 1900,
  onProgress?: (stages: Stage[], current: number) => void
) {
  const item = getItem(id);
  if (!item) return;

  // A link has no readable text in M0, so the user's note carries the signal.
  // That is also true in M1 for anything the fetcher fails on.
  const basis = [item.userNote, item.kind === "note" ? item.title : ""]
    .filter(Boolean)
    .join(". ");
  const e = extract(basis || item.title);
  const title = basis ? e.title : titleFromUrl(item);

  const stages = stagesFor(item);
  const details = [
    sourceDetail(item),
    title,
    e.dateLabel ?? (e.dueAt ? e.dueAt.toDateString() : "No date in the text"),
  ];

  stages.forEach((_, n) => {
    setTimeout(
      () =>
        onProgress?.(
          // detail only on steps that have actually finished
          stages.map((st, i) => (i <= n ? { ...st, detail: details[i] } : st)),
          n
        ),
      (delay / stages.length) * n
    );
  });

  setTimeout(() => {
    if (getItem(id)?.status !== "reading") return;
    updateItem(id, {
      status: "ready",
      title,
      door: e.destination,
      dueAt: e.dueAt?.toISOString(),
      dateLabel: e.dateLabel ?? undefined,
      nextAction: e.nextAction ?? undefined,
    });
  }, delay);
}

function titleFromUrl(item: Item): string {
  if (item.kind === "screenshot") return "Screenshot";
  try {
    const u = new URL(item.url ?? "");
    const last = u.pathname.split("/").filter(Boolean).pop() ?? u.hostname;
    return decodeURIComponent(last).replace(/[-_]+/g, " ").slice(0, 80) || u.hostname;
  } catch {
    return item.title;
  }
}

// --- seed -----------------------------------------------------------------
// Enough shape to build against: one urgent, one far off, one actionable with
// no date, two pure memory, one failed. Every state a card has to render.

function daysFromNow(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

function hoursAgo(n: number): string {
  return new Date(Date.now() - n * 3600_000).toISOString();
}

function seed(): Item[] {
  return [
    {
      id: "seed-chevening",
      kind: "link",
      source: "web",
      url: "https://www.chevening.org/scholarships/",
      status: "ready",
      title: "Chevening Scholarship 2027",
      summary:
        "Fully funded one-year master's in the UK. Two academic references and two years' work experience required.",
      door: "calendar",
      dueAt: daysFromNow(4),
      dateLabel: "closes 30 September",
      userNote: "Want to apply — ask Dr. B for a reference",
      createdAt: hoursAgo(30),
    },
    {
      id: "seed-visa",
      kind: "screenshot",
      source: "image",
      imageUrl: "/owl.png",
      status: "ready",
      title: "Visa appointment confirmation",
      summary: "Biometrics appointment. Bring passport and the printed form.",
      door: "calendar",
      dueAt: daysFromNow(22),
      dateLabel: "on 27 October",
      createdAt: hoursAgo(52),
    },
    {
      id: "seed-refs",
      kind: "note",
      source: "note",
      status: "ready",
      title: "Email Dr. B about the reference letter",
      door: "list",
      nextAction: "Email Dr. B about the reference letter",
      createdAt: hoursAgo(6),
    },
    {
      id: "seed-negotiate",
      kind: "link",
      source: "youtube",
      url: "https://www.youtube.com/watch?v=example",
      status: "ready",
      title: "How to negotiate an offer",
      summary:
        "Never name the first number. Anchor on the range for the role, not on what you earn now.",
      door: "memory",
      createdAt: hoursAgo(2),
    },
    {
      id: "seed-lagos",
      kind: "link",
      source: "tiktok",
      url: "https://www.tiktok.com/@example/video/1",
      status: "ready",
      title: "Three cafés in Lagos with real wifi",
      door: "memory",
      createdAt: hoursAgo(19),
    },
    {
      id: "seed-failed",
      kind: "link",
      source: "instagram",
      url: "https://www.instagram.com/p/example/",
      status: "failed",
      title: "instagram.com/p/example",
      createdAt: hoursAgo(9),
    },
  ];
}
