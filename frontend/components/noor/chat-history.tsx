"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Bars3Icon, PencilSquareIcon } from "@heroicons/react/24/outline";
import { listChats } from "@/lib/chat";
import type { ChatSummaryDTO } from "@shared/types";

// Past chats, in a side panel — like ChatGPT. The Chat tab opens on a fresh
// chat; history is one tap away, never in the way.
//
// A native <dialog> (showModal): backdrop, Esc to close, focus kept inside, no
// dependency. The list loads each time the panel opens, so it is never stale.

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function group(chats: ChatSummaryDTO[]) {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const out: { label: string; chats: ChatSummaryDTO[] }[] = [];
  for (const c of chats) {
    const k = dayKey(new Date(c.updatedAt));
    const label = k === dayKey(today) ? "Today" : k === dayKey(yesterday) ? "Yesterday" : "Earlier";
    const last = out.at(-1);
    if (last?.label === label) last.chats.push(c);
    else out.push({ label, chats: [c] });
  }
  return out;
}

/** The ☰ button and the panel it opens. `current` highlights the open chat. */
export function ChatHistory({ current }: { current?: string }) {
  const panel = useRef<HTMLDialogElement>(null);
  const [chats, setChats] = useState<ChatSummaryDTO[] | null>(null);
  const [failed, setFailed] = useState(false);

  function open() {
    setFailed(false);
    panel.current?.showModal();
    listChats().then(setChats).catch(() => setFailed(true));
  }
  const close = () => panel.current?.close();

  return (
    <>
      <button type="button" onClick={open} aria-label="Your chats" className="flex size-10 items-center justify-center text-paper">
        <Bars3Icon aria-hidden className="size-6" />
      </button>

      <dialog
        ref={panel}
        aria-label="Your chats"
        // a click on the backdrop lands on the dialog element itself
        onClick={(e) => e.target === panel.current && close()}
        className="m-0 h-[100svh] max-h-none w-[82%] max-w-[320px] bg-ink p-0 text-paper backdrop:bg-black/55"
      >
        <div className="flex h-full flex-col px-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href="/app/chat"
            onClick={close}
            className="flex items-center gap-3 rounded-md px-3 py-3 text-[16px] text-paper active:bg-raised"
          >
            <PencilSquareIcon aria-hidden className="size-5" />
            New chat
          </Link>

          <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
            {failed && <p className="px-3 text-[14px] text-alert">Couldn&apos;t load your chats.</p>}
            {chats?.length === 0 && <p className="px-3 text-[14px] text-muted">No chats yet. Ask something to start one.</p>}
            {chats &&
              group(chats).map((g) => (
                <section key={g.label} className="mb-4">
                  <h2 className="px-3 pb-1 text-[12px] font-semibold tracking-[0.12em] text-muted">{g.label.toUpperCase()}</h2>
                  <ul>
                    {g.chats.map((c) => (
                      <li key={c.id}>
                        <Link
                          href={`/app/chat/${c.id}`}
                          onClick={close}
                          aria-current={c.id === current ? "page" : undefined}
                          className={`block truncate rounded-md px-3 py-2.5 text-[15px] ${c.id === current ? "bg-raised text-paper" : "text-paper/85 active:bg-raised"}`}
                        >
                          {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
