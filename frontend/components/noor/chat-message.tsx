"use client";

import { ItemCard } from "./item-card";
import { paragraphs } from "@/lib/chat";
import type { ChatMessageDTO } from "@shared/types";

// One message in an Ask noor thread. Yours: a bubble on the right. Noor's: plain
// text on the left, any "Suggestion:" paragraph as a labelled block (a
// recommendation is never passed off as a fact — spec §5), then the cited saves
// as real ItemCards you can tick. Markers like [#2] are hidden; the cards are
// the citation.

export function ChatMessage({ message, onTick }: { message: ChatMessageDTO; onTick: (id: string) => void }) {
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
      {paragraphs(message.content).map((p, i) =>
        p.suggestion ? (
          <div key={i} className="border-l-2 border-line pl-3">
            <p className="text-[12px] font-semibold tracking-[0.08em] text-muted">SUGGESTION</p>
            <p className="mt-0.5 text-[15px] leading-[1.5] text-paper/85">{p.text}</p>
          </div>
        ) : (
          <p key={i} className="text-[15px] leading-[1.5] text-paper">
            {p.text}
          </p>
        ),
      )}
      {message.items.length > 0 && (
        <div className="space-y-2 pt-1">
          {message.items.map((item) => (
            <ItemCard key={item.id} item={item} onTick={() => onTick(item.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
