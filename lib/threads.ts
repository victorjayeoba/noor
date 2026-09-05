"use client";

// Conversations. M0: localStorage. M1: the `threads` and `messages` tables in
// docs/trd.md §3 — the shape here is deliberately theirs.
//
// Threads persist. An earlier draft kept one throwaway conversation per session
// on the grounds that a chat log you never re-read is a graveyard; separate,
// named conversations are a different thing — you come back to "the Chevening
// one" the way you come back to a folder.

import type { Msg } from "./chat";

export type Thread = {
  id: string;
  title: string;
  messages: Msg[];
  createdAt: string;
  updatedAt: string;
};

const KEY = "noor.threads.v1";
const CURRENT = "noor.thread.current";
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function subscribeThreads(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function read(): Thread[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as Thread[];
  } catch {
    return [];
  }
}

function write(threads: Thread[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(threads));
  } catch {}
  emit();
}

/** Newest activity first — a conversation you just used is the one you want. */
export function listThreads(): Thread[] {
  return read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getThread(id: string): Thread | undefined {
  return read().find((t) => t.id === id);
}

export function newThread(): Thread {
  const now = new Date().toISOString();
  const t: Thread = {
    id: crypto.randomUUID(),
    title: "New chat",
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  write([t, ...read()]);
  setCurrentId(t.id);
  return t;
}

export function currentId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CURRENT);
  } catch {
    return null;
  }
}

export function setCurrentId(id: string) {
  try {
    window.localStorage.setItem(CURRENT, id);
  } catch {}
  emit();
}

/** The open conversation, creating one on first run. */
export function currentThread(): Thread {
  const id = currentId();
  const found = id ? getThread(id) : undefined;
  if (found) return found;
  const existing = listThreads()[0];
  if (existing) {
    setCurrentId(existing.id);
    return existing;
  }
  return newThread();
}

/**
 * Titles come from the first thing YOU said, not from Noor's opener — every
 * thread would otherwise be called "Afternoon." Trimmed to fit a drawer row.
 */
function titleFrom(messages: Msg[]): string {
  const first = messages.find((m) => m.role === "you")?.text.trim();
  if (!first) return "New chat";
  const clean = first.replace(/^https?:\/\//, "").replace(/\s+/g, " ");
  return clean.length > 42 ? clean.slice(0, 42).trimEnd() + "…" : clean;
}

export function saveMessages(id: string, messages: Msg[]) {
  write(
    read().map((t) =>
      t.id === id
        ? {
            ...t,
            messages,
            title: t.title === "New chat" ? titleFrom(messages) : t.title,
            updatedAt: new Date().toISOString(),
          }
        : t
    )
  );
}

export function removeThread(id: string) {
  const left = read().filter((t) => t.id !== id);
  write(left);
  if (currentId() === id && left.length) setCurrentId(left[0].id);
}
