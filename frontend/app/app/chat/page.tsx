"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpIcon } from "@heroicons/react/24/solid";
import { ChatHistory } from "@/components/noor/chat-history";
import { createChat } from "@/lib/chat";

// Chat — "Ask noor" opens on a fresh chat, like ChatGPT. No chat (and no chat
// id) exists until the first message is sent: opening the tab and leaving
// creates nothing. Past chats are in the ☰ panel.
// docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md §8.

// Starters map to the tools (list_deadlines, list_open, list_done), so each one
// gets a real answer on a fresh account's very first try.
const STARTERS = ["What's closing this week?", "What's still waiting on me?", "What did I finish this week?"];

export default function NewChat() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    try {
      const id = await createChat();
      router.replace(`/app/chat/${id}?ask=${encodeURIComponent(q)}`);
    } catch {
      setError("Couldn't start a chat. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex h-full max-w-[640px] flex-col">
      <header className="flex shrink-0 items-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <ChatHistory />
      </header>

      <div className="flex min-h-0 flex-1 flex-col justify-center px-5">
        <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] text-paper">Ask noor</h1>
        <p className="mt-2 text-[15px] leading-[1.5] text-muted">
          Ask about anything you&apos;ve saved. Noor answers from your saves and hands them back, ready to act on.
        </p>
        <div className="mt-6 flex flex-col items-start gap-2">
          {STARTERS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void start(s)}
              className="rounded-full bg-raised px-4 py-2.5 text-left text-[15px] text-paper active:bg-raised/70 disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
        {error && <p role="alert" className="mt-4 text-[14px] text-alert">{error}</p>}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void start(text); }} className="shrink-0 px-5 pb-3">
        <div className="flex items-center gap-2 rounded-full bg-raised py-1.5 pr-1.5 pl-5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask about anything you've saved"
            aria-label="Ask noor"
            maxLength={2_000}
            className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-paper outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={!text.trim() || busy}
            aria-label="Send"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chalk text-on-chalk disabled:bg-paper/20"
          >
            <ArrowUpIcon aria-hidden className="size-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
