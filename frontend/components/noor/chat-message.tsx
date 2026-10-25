"use client";

import { ItemCard } from "./item-card";
import { blocks, inline } from "@/lib/chat";
import type { ChatMessageDTO } from "@shared/types";

// One message in an Ask noor thread. Yours: a bubble on the right. Noor's: plain
// text on the left (bullets and **bold** rendered, never shown as raw
// asterisks), any "Suggestion:" paragraph as a labelled block (a recommendation
// is never passed off as a fact — spec §5), then the cited saves as real
// ItemCards (tap one to open it). Markers like [#2] are hidden; the cards are the
// citation.

function Rich({ text }: { text: string }) {
  return (
    <>
      {inline(text).map((s, i) => (s.bold ? <strong key={i} className="font-semibold">{s.text}</strong> : <span key={i}>{s.text}</span>))}
    </>
  );
}

export function ChatMessage({ message }: { message: ChatMessageDTO }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-raised px-4 py-2.5 text-[15px] leading-[1.45] text-paper">
          {message.content}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {blocks(message.content).map((b, i) =>
        b.kind === "list" ? (
          <ul key={i} className="space-y-1.5">
            {b.items.map((item, j) => (
              <li key={j} className="flex gap-2.5 text-[15px] leading-[1.5] text-paper">
                <span aria-hidden className="mt-[0.65em] size-1 shrink-0 rounded-full bg-muted" />
                <span><Rich text={item} /></span>
              </li>
            ))}
          </ul>
        ) : b.suggestion ? (
          <div key={i} className="border-l-2 border-line pl-3">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-muted">SUGGESTION</p>
            <p className="mt-0.5 whitespace-pre-line text-[15px] leading-[1.5] text-paper/85"><Rich text={b.text} /></p>
          </div>
        ) : (
          <p key={i} className="whitespace-pre-line text-[15px] leading-[1.5] text-paper">
            <Rich text={b.text} />
          </p>
        ),
      )}
      {message.items.length > 0 && (
        <div className="space-y-2 pt-1">
          {message.items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
