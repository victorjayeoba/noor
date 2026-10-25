"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpIcon } from "@heroicons/react/24/solid";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import ScrambleIn from "@/components/fancy/text/scramble-in";
import { ChatHistory } from "@/components/noor/chat-history";
import { ChatMessage } from "@/components/noor/chat-message";
import { ItemCard } from "@/components/noor/item-card";
import { getChat, sendMessage } from "@/lib/chat";
import type { ChatMessageDTO, ItemDTO } from "@shared/types";

// Starters for a chat opened from a card's owl. "this" is [#1] in the register,
// so each one resolves without a search.
const ABOUT_STARTERS = ["What do I need for this?", "How do I start?", "Sum it up"];

// One Ask noor chat. docs/superpowers/specs/2026-10-25-ask-noor-chat-design.md §8.
// Arriving with ?ask=… (from the chat list or the + menu) sends that question
// once, then drops it from the URL so a refresh doesn't ask again.
//
// Motion: only the "looking through your saves…" scramble — the same meaning as
// a card's "reading…" (noor is thinking). Nothing else moves.

export default function ChatThread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const ask = useSearchParams().get("ask");

  const [title, setTitle] = useState("");
  const [origin, setOrigin] = useState<ItemDTO | null>(null); // the save this chat is about
  const [messages, setMessages] = useState<ChatMessageDTO[] | null>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  // A superseded load is ignored: React runs this effect twice in development,
  // and a late empty load used to land after the first question's bubble and
  // wipe it from the screen.
  useEffect(() => {
    let stale = false;
    getChat(id)
      .then((c) => {
        if (stale) return;
        setTitle(c.title);
        setOrigin(c.origin);
        setMessages(c.messages);
      })
      .catch(() => { if (!stale) setError("Couldn't open this chat."); });
    return () => { stale = true; };
  }, [id]);

  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);

  /** retry: the bubble is already on screen and the server won't store it twice. */
  async function send(q: string, retry = false) {
    const question = q.trim();
    if (!question || pending) return;
    setError(null);
    setFailedQuestion(null);
    setPending(true);
    if (!retry) {
      setText("");
      // shown at once; the server has written it before any model call (rule 8)
      setMessages((m) => [...(m ?? []), { id: `local-${Date.now()}`, role: "user", content: question, createdAt: new Date().toISOString(), items: [] }]);
    }
    try {
      const reply = await sendMessage(id, question);
      setMessages((m) => [...(m ?? []), reply]);
      // the server titles a chat with its first question; mirror it without a refetch
      setTitle((t) => (t === "New chat" ? (question.length > 60 ? `${question.slice(0, 57).trimEnd()}…` : question) : t));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't answer just now.");
      setFailedQuestion(question);
    } finally {
      setPending(false);
    }
  }

  // the question carried in from the list or the + menu — sent once
  useEffect(() => {
    if (!ask || asked.current || messages === null) return;
    asked.current = true;
    router.replace(`/app/chat/${id}`);
    void send(ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send once, when the chat has loaded
  }, [ask, messages === null]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, pending]);


  return (
    <div className="mx-auto flex h-full max-w-[640px] flex-col">
      <header className="flex shrink-0 items-center gap-1 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <ChatHistory current={id} />
        <h1 className="min-w-0 flex-1 truncate text-center text-[16px] font-semibold text-paper">{title || "Ask noor"}</h1>
        <Link href="/app/chat" aria-label="New chat" className="flex size-10 items-center justify-center text-paper">
          <PencilSquareIcon aria-hidden className="size-5" />
        </Link>
      </header>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pt-2 pb-4">
        {/* the save this chat is about, with starters until the first question */}
        {origin && (
          <div>
            <ItemCard item={origin} />
            {messages?.length === 0 && !pending && (
              <div className="mt-4 flex flex-wrap gap-2">
                {ABOUT_STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="rounded-full bg-raised px-4 py-2 text-[14px] text-paper active:bg-raised/70"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {messages?.map((m) => <ChatMessage key={m.id} message={m} />)}
        {pending && (
          <p className="text-[14px] text-muted">
            <ScrambleIn text="Looking through your saves…" scrambleSpeed={40} scrambledLetterCount={6} scrambledClassName="text-muted" />
          </p>
        )}
        {error && (
          <p role="alert" className="text-[14px] text-alert">
            {error}
            {failedQuestion && (
              <>
                {" "}
                <button type="button" onClick={() => void send(failedQuestion, true)} className="text-paper underline underline-offset-4">
                  Try again
                </button>
              </>
            )}
          </p>
        )}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); void send(text); }}
        className="shrink-0 px-5 pb-3"
      >
        <div className="flex items-center gap-2 rounded-full bg-raised py-1.5 pr-1.5 pl-5">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask a follow-up…"
            aria-label="Ask noor"
            maxLength={2_000}
            className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-paper outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={!text.trim() || pending}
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
