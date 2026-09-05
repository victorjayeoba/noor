"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Bars3BottomLeftIcon, ArrowUpRightIcon, Cog6ToothIcon } from "@heroicons/react/24/outline";
import Typewriter from "@/components/fancy/text/typewriter";
import { Owl } from "@/components/noor/owl";
import { ItemCard } from "@/components/noor/item-card";
import { Composer, type Draft } from "@/components/noor/composer";
import { VoiceChat } from "@/components/noor/voice-chat";
import { Working } from "@/components/noor/working";
import { ThreadDrawer } from "@/components/noor/thread-drawer";
import {
  currentThread,
  newThread,
  saveMessages,
  setCurrentId,
  subscribeThreads,
  type Thread,
} from "@/lib/threads";
import { addItem, getItem, listItems, resolveItem, subscribe, type Item, type Stage } from "@/lib/db";
import { answer, askIntent, classify, filed, msg, opener, splitCapture, type Msg } from "@/lib/chat";
import { parseDate } from "@/lib/date";

// Home — the conversation. docs/screens.md §5.
//
// Onboarding promises something that listens and files things for you; a card
// feed does not keep that promise. So Home is the same conversation, continued:
// Noor opens with what actually matters, and one box does capture, questions
// and voice.
//
// The thread is fresh each session on purpose. A chat log you never re-read is
// a graveyard; what was said is disposable, what was *saved* lives in the tabs.

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function useItems(): Item[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(listItems()),
    () => "[]"
  );
  return JSON.parse(raw) as Item[];
}

function Cards({ ids, items }: { ids: string[]; items: Item[] }) {
  const found = ids.map((id) => items.find((i) => i.id === id)).filter(Boolean) as Item[];
  if (found.length === 0) return null;
  return (
    <div className="mt-3 space-y-2">
      {found.map((i) => (
        <ItemCard key={i.id} item={i} urgent={found.length === 1 && !!i.dueAt} />
      ))}
    </div>
  );
}

export default function Home() {
  const items = useItems();
  const [thread, setThread] = useState<Msg[]>([]);
  // the named steps Noor is working through, and which one is in flight
  const [work, setWork] = useState<{ stages: Stage[]; current: number } | null>(
    null
  );
  const [voice, setVoice] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [threadId, setThreadId] = useState("");
  const fill = useRef<((t: string, photo?: boolean) => void) | null>(null);
  const foot = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // Noor speaks once, on open, and leads with the fact. Rule 6's deliberate
  // exception — it earns the first person by being useful, then goes quiet.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const t = currentThread();
    setThreadId(t.id);
    if (t.messages.length) return setThread(t.messages);

    let name = "";
    try {
      name = JSON.parse(localStorage.getItem("noor.profile") ?? "{}").name ?? "";
    } catch {}
    setThread([opener(listItems(), name)]);
  }, []);

  // persist as the conversation moves; the title comes from the first thing
  // YOU said, so an empty thread is not saved under Noor's greeting
  useEffect(() => {
    if (!threadId || thread.length === 0) return;
    saveMessages(threadId, thread);
  }, [threadId, thread]);



  function openThread(t: Thread) {
    setCurrentId(t.id);
    setThreadId(t.id);
    setThread(t.messages);
    setDrawer(false);
  }

  function startNew() {
    const t = newThread();
    setThreadId(t.id);
    let name = "";
    try {
      name = JSON.parse(localStorage.getItem("noor.profile") ?? "{}").name ?? "";
    } catch {}
    setThread([opener(listItems(), name)]);
    setDrawer(false);
  }

  useEffect(() => {
    foot.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread, work]);

  const say = useCallback((m: Msg) => setThread((t) => [...t, m]), []);

  /**
   * The one pipeline. Text and voice both come through here, so what Noor says
   * aloud is exactly what the thread records — no second code path to drift.
   */
  const respond = useCallback(
    async ({ text, imageUrl, intent }: Draft): Promise<Msg> => {
      say(msg({ role: "you", text: text || "Screenshot" }));

      // An armed command states the intent outright. Otherwise read it — and
      // if that read is not confident, ask rather than pick. lib/chat.ts
      let decided = intent;
      if (!decided) {
        if (imageUrl) decided = "capture";
        else {
          const read = classify(text);
          if (!read.confident) {
            const reply = askIntent(text);
            say(reply);
            return reply;
          }
          decided = read.intent;
        }
      }

      if (decided === "query") {
        setWork({ stages: [{ label: "Searching what you've saved" }], current: 0 });
        await wait(600);
        setWork(null);
        const reply = answer(text, listItems());
        say(reply);
        return reply;
      }

      // "Remind me" without a date is the one case worth pushing back on: the
      // command promises the calendar, and rule 9 forbids inventing a date to
      // put it there. So ask, rather than filing it somewhere it will be lost.
      if (decided === "remind" && !parseDate(text)) {
        const reply = msg({
          role: "noor",
          text: "When? Give me a date and I'll put it on the calendar.",
        });
        say(reply);
        return reply;
      }

      // "<url> — want to apply" is one thought: the link is the item, the rest
      // is the note. That is why there is no separate note field here.
      const { url, note } = splitCapture(text);
      const item = addItem({
        text: url ?? text,
        imageUrl,
        note: url || imageUrl ? note : undefined,
      });

      // the steps, and their details, come from the store — next to the work
      // they describe, so they cannot drift from what actually happened
      resolveItem(item.id, 1500, (stages, current) => setWork({ stages, current }));
      await wait(1650);
      setWork(null);

      const done = getItem(item.id);
      const reply = done
        ? filed(done)
        : msg({ role: "noor", text: "Saved." });
      say(reply);
      return reply;
    },
    [say]
  );

  const onSend = useCallback((d: Draft) => void respond(d), [respond]);


  // Voice hands its utterance to the same pipeline and speaks back the reply.
  const onSay = useCallback(
    async (text: string) => (await respond({ text })).text,
    [respond]
  );

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Chats"
          className="p-1"
        >
          <Bars3BottomLeftIcon className="size-6 text-muted" />
        </button>

        <span className="flex items-center gap-2">
          <Owl className="size-7 text-citron" />
          <span className="font-display text-[20px] font-semibold text-paper">
            noor
          </span>
        </span>

        <Link href="/app/settings" aria-label="Settings" className="p-1">
          <Cog6ToothIcon className="size-6 text-muted" />
        </Link>
      </header>

      {/* Top-anchored: the opening line sits where the eye starts, and the
          conversation runs down from it. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-7 px-5 pb-4">
          {thread.map((m, n) =>
            m.role === "you" ? (
              <div key={m.id} className="flex justify-end">
                <p className="max-w-[80%] rounded-[18px] rounded-br-[6px] bg-raised px-4 py-2.5 text-[16px] leading-[1.45] text-paper">
                  {m.text}
                </p>
              </div>
            ) : (
              <div key={m.id}>
                {/* only the opening line types itself — after that Noor is
                    answering, and watching an answer type out is a wait */}
                {n === 0 ? (
                  <Typewriter
                    text={m.text}
                    as="p"
                    loop={false}
                    speed={18}
                    showCursor={false}
                    className="whitespace-pre-line text-[16.5px] leading-[1.62] text-paper"
                  />
                ) : (
                  <p className="whitespace-pre-line text-[16.5px] leading-[1.62] text-paper">
                    {m.text}
                  </p>
                )}

                {m.itemIds && <Cards ids={m.itemIds} items={items} />}

                {m.choose && (
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void respond({ text: m.choose!.text, intent: "capture" })}
                      className="btn-pill bg-citron text-[15px] text-ink"
                    >
                      Save it
                    </button>
                    <button
                      type="button"
                      onClick={() => void respond({ text: m.choose!.text, intent: "query" })}
                      className="btn-pill bg-raised text-[15px] text-paper"
                    >
                      Search for it
                    </button>
                  </div>
                )}

                {m.suggestions && (
                  <div className="mt-5 space-y-1">
                    {m.suggestions.map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => fill.current?.(s.fill, s.photo)}
                        className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-[12px] px-2 py-2.5 text-left text-[16px] text-paper transition-colors active:bg-raised"
                      >
                        <ArrowUpRightIcon className="size-[18px] shrink-0 text-muted" />
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {work && <Working stages={work.stages} current={work.current} />}

          <div ref={foot} />
        </div>
      </div>

      <div className="shrink-0 px-4 pb-2">
        <Composer onSend={onSend} onVoice={() => setVoice(true)} fillRef={fill} />
      </div>

      {voice && <VoiceChat onClose={() => setVoice(false)} onSay={onSay} />}

      {drawer && (
        <ThreadDrawer
          currentId={threadId}
          onOpen={openThread}
          onNew={startNew}
          onClose={() => setDrawer(false)}
        />
      )}
    </div>
  );
}
