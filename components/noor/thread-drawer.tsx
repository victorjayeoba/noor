"use client";

import { useEffect } from "react";
import {
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { listThreads, removeThread, type Thread } from "@/lib/threads";

// Conversations, in a panel off the left edge. A drawer rather than a tab
// because switching threads is occasional — it should be reachable, not
// permanently occupying a quarter of a phone screen.

function ago(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hrs = Math.round(mins / 60);
  return hrs < 24 ? `${hrs}h` : `${Math.round(hrs / 24)}d`;
}

export function ThreadDrawer({
  currentId,
  onOpen,
  onNew,
  onClose,
}: {
  currentId: string;
  onOpen: (t: Thread) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const threads = listThreads();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="relative flex w-[19rem] max-w-[82vw] flex-col bg-raised pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between px-4 pb-3">
          <span className="text-[13px] font-semibold tracking-[0.1em] text-muted">
            CHATS
          </span>
          <button type="button" onClick={onClose} aria-label="Close">
            <XMarkIcon className="size-6 text-muted" />
          </button>
        </div>

        <button
          type="button"
          onClick={onNew}
          className="mx-2 mb-2 flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-left text-[15px] text-paper transition-colors active:bg-line"
        >
          <PencilSquareIcon className="size-5 text-citron" />
          New chat
        </button>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {threads.map((t) => (
            <div
              key={t.id}
              className={`group flex items-center gap-1 rounded-[12px] ${
                t.id === currentId ? "bg-line" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => onOpen(t)}
                className="min-w-0 flex-1 px-3 py-2.5 text-left"
              >
                <span className="block truncate text-[15px] text-paper">
                  {t.title}
                </span>
                <span className="block text-[12px] text-muted">
                  {ago(t.updatedAt)}
                </span>
              </button>
              {threads.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeThread(t.id)}
                  aria-label={`Delete ${t.title}`}
                  className="mr-2 p-2 text-muted"
                >
                  <TrashIcon className="size-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="flex-1 bg-ink/70"
      />
    </div>
  );
}
