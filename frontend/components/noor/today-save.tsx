"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChatBubbleOvalLeftEllipsisIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  LinkIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { addItem } from "@/lib/db";

// The + : everything you can start from Today. A floating button bottom-right,
// above the tab bar, opens a bottom sheet with a short menu:
//   - Save a link or note  → the field (works now; the Shortcut is the main way
//     in, this is the in-app fallback)
//   - Ask noor             → a new chat (docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md)
//
// The sheet is a native <dialog> (showModal): backdrop, Esc to close, focus
// kept inside, no dependency — the kit has no sheet.
//
// The + is grey, not chalk: on Today the tick is the one primary action
// (rule 7), so the + must not out-shout it.
//
// Rule 8: the text leaves the field only once the save has a row. On failure
// the sheet stays open with the text still in it. On success it closes and the
// save appears on the list as "reading…" (addItem is optimistic).

export function TodaySave() {
  const router = useRouter();
  const sheet = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"menu" | "save">("menu");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  function open() {
    setFailed(false);
    setMode("menu");
    sheet.current?.showModal();
  }

  /** "Ask noor" opens a fresh chat. Nothing is created until the first message. */
  function askNoor() {
    sheet.current?.close();
    router.push("/app/chat");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await addItem({ text: t });
      setText("");
      sheet.current?.close();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="New"
        className="fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 flex size-14 items-center justify-center rounded-full bg-raised text-paper shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform active:scale-95"
      >
        <PlusIcon aria-hidden className="size-6" strokeWidth={2} />
      </button>

      <dialog
        ref={sheet}
        aria-label={mode === "menu" ? "New" : "Save a link or a note"}
        // a click on the backdrop lands on the dialog element itself
        onClick={(e) => e.target === sheet.current && sheet.current?.close()}
        className="m-0 mt-auto w-full max-w-none rounded-t-2xl bg-raised p-0 text-paper backdrop:bg-black/55"
      >
        {mode === "menu" ? (
          <div className="px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              autoFocus
              onClick={() => setMode("save")}
              className="flex w-full items-center gap-4 rounded-md px-3 py-3.5 text-left active:bg-ink/60"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink">
                <LinkIcon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px]">Save a link or note</span>
                <span className="block text-[13px] text-muted">From Instagram, TikTok, X or YouTube</span>
              </span>
              <ChevronRightIcon aria-hidden className="size-4 text-muted" />
            </button>

            <button
              type="button"
              onClick={askNoor}
              className="flex w-full items-center gap-4 rounded-md px-3 py-3.5 text-left active:bg-ink/60"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink">
                <ChatBubbleOvalLeftEllipsisIcon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px]">Ask noor</span>
                <span className="block text-[13px] text-muted">Find anything you&apos;ve saved</span>
              </span>
              <ChevronRightIcon aria-hidden className="size-4 text-muted" />
            </button>
          </div>
        ) : (
        <form onSubmit={save} className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setMode("menu")}
            aria-label="Back"
            className="-ml-2 flex size-9 items-center justify-center text-muted"
          >
            <ChevronLeftIcon aria-hidden className="size-5" />
          </button>
          <p className="mt-1 text-[17px] font-semibold">Save something</p>
          <p className="mt-1 text-[14px] text-muted">A link from Instagram, TikTok, X or YouTube, or a note.</p>

          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="paste a link or a note"
            aria-label="Link or note"
            className="mt-4 w-full rounded-md bg-ink px-4 py-3.5 text-[16px] text-paper outline-none ring-1 ring-transparent placeholder:text-muted focus:ring-line"
          />

          {failed && (
            <p className="mt-2 text-[13px] text-alert">Didn&apos;t save. It&apos;s still in the box — try again.</p>
          )}

          <button
            type="submit"
            disabled={!text.trim() || busy}
            className="btn-pill mt-4 min-h-14 w-full bg-chalk text-[17px] text-on-chalk disabled:opacity-35"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
        )}
      </dialog>
    </>
  );
}
