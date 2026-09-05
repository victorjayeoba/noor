"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { ItemCard } from "./item-card";
import type { Item } from "@/lib/db";

// A deck for SOON. The nearest deadline is the face of it; the rest peek out
// behind so you can see there is more without them competing for the same
// attention. Capped at five — past that the peek is a smear, and anything
// beyond a week belongs to Calendar anyway.
//
// Not from the kit: box-carousel is a 3D rotating box, which is a different
// idea. This is a stack.

const MAX = 5;
const PEEK = 10; // px each card sits below the one in front
const SHRINK = 0.035; // scale step, so depth reads without a shadow

export function CardStack({ items }: { items: Item[] }) {
  const reduce = useReducedMotion();
  const deck = items.slice(0, MAX);
  const [top, setTop] = useState(0);

  // One card is a card, not a deck.
  if (deck.length <= 1) {
    return deck[0] ? <ItemCard item={deck[0]} urgent /> : null;
  }

  const advance = () => setTop((t) => (t + 1) % deck.length);

  // Depth is fixed by position in the stack, not by array index, so the deck
  // stays still while the contents rotate through it.
  const depthOf = (i: number) => (i - top + deck.length) % deck.length;
  const visible = Math.min(deck.length, 3);

  return (
    <div>
      <div
        className="relative"
        style={{ height: 82 + (visible - 1) * PEEK }}
      >
        {deck.map((item, i) => {
          const depth = depthOf(i);
          const hidden = depth >= visible;

          return (
            <motion.div
              key={item.id}
              className="absolute inset-x-0 top-0"
              style={{ zIndex: deck.length - depth }}
              animate={{
                y: depth * PEEK,
                scale: 1 - depth * SHRINK,
                opacity: hidden ? 0 : 1,
              }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 340, damping: 34 }
              }
              // only the face of the deck takes input
              drag={depth === 0 && !reduce ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) > 70) advance();
              }}
              aria-hidden={depth !== 0}
            >
              <div
                className={depth === 0 ? "" : "pointer-events-none"}
                // cards behind must not be reachable by tap or keyboard
                inert={depth === 0 ? undefined : true}
              >
                <ItemCard item={item} urgent={depth === 0} />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Swiping is not discoverable on its own, so the control is explicit —
          and it is the only way through for keyboard and reduced motion. */}
      <div className="mt-3 flex items-center gap-3">
        <div className="flex gap-1.5" aria-hidden>
          {deck.map((item, i) => (
            <span
              key={item.id}
              className={`h-[3px] w-5 rounded-full transition-colors ${
                i === top ? "bg-citron" : "bg-line"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={advance}
          className="ml-auto flex items-center gap-1 text-[13px] text-muted"
        >
          {top + 1} of {deck.length}
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
