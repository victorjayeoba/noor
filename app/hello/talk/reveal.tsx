"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import ScrambleIn from "@/components/fancy/text/scramble-in";
import TextHighlighter from "@/components/fancy/text/text-highlighter";
import { extract } from "@/lib/extract";
import { daysUntil, formatDate } from "@/lib/date";
import type { Answers } from "./steps";

// The demo. Beats are load-bearing — docs/motion.md.
// 400ms hold → scramble-in → citron highlighter on the date phrase →
// NumberFlow counts the days → noor confirms.
export function Reveal({
  answers,
  result,
  onDone,
}: {
  answers: Answers;
  result: ReturnType<typeof extract>;
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<"hold" | "thinking" | "found">(
    reduce ? "found" : "hold"
  );

  useEffect(() => {
    if (reduce) return;
    const a = setTimeout(() => setPhase("thinking"), 400);
    const b = setTimeout(() => setPhase("found"), 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [reduce]);

  // What noor actually captured. Without this the screen has nothing to show
  // when there is no dated item, which is most of the time.
  const captured = [
    answers.name && { label: "I'll call you", value: answers.name },
    answers.purpose && { label: "I'm here to", value: answers.purpose },
    answers.focus && { label: "Watching", value: answers.focus },
  ].filter(Boolean) as { label: string; value: string }[];

  const said = answers.oneThing ?? "";
  const label = result.dateLabel;
  const cut = label ? said.toLowerCase().indexOf(label.toLowerCase()) : -1;
  const days = result.dueAt ? daysUntil(result.dueAt) : null;

  // Every branch demonstrates one of the three doors, so the demo cannot fail.
  const confirmation = !said.trim()
    ? captured.length > 0
      ? "That's everything. Send me a link, a thought, or a screenshot and forget it."
      : "Nothing to go on yet — but the box is open. Send me anything."
    : result.destination === "calendar"
      ? `${formatDate(result.dueAt!)}. I've got it.`
      : result.destination === "list"
        ? "No date on that one. It's on your list."
        : "Nothing to schedule. That one's in your memory.";

  return (
    <main className="on-dark flex min-h-[100svh] flex-col justify-center bg-ink px-6 py-12">
      <div className="mx-auto w-full max-w-[30rem]">
        {!said.trim() && captured.length > 0 && (
          <dl className="mb-9 space-y-5">
            {captured.map((c) => (
              <div key={c.label}>
                <dt className="text-[13px] tracking-[0.1em] text-muted">
                  {c.label}
                </dt>
                <dd className="mt-1 text-[21px] leading-[1.4] text-paper">
                  {c.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        <p className="text-[22px] leading-[1.5] text-paper">
          {phase === "thinking" && !reduce ? (
            <ScrambleIn text={said} scrambleSpeed={26} scrambledLetterCount={5} />
          ) : cut >= 0 && label && phase === "found" ? (
            <>
              {said.slice(0, cut)}
              <TextHighlighter
                highlightColor="#FAFC9C"
                triggerType="auto"
                className="text-ink"
              >
                {said.slice(cut, cut + label.length)}
              </TextHighlighter>
              {said.slice(cut + label.length)}
            </>
          ) : (
            said
          )}
        </p>

        {phase === "found" && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
          >
            {days !== null && (
              <p className="mt-9 flex items-baseline gap-3">
                <span className="tabular font-display text-[68px] font-semibold leading-none text-citron">
                  <NumberFlow value={days} />
                </span>
                <span className="text-[18px] text-muted">
                  {days === 1 ? "day" : "days"}
                </span>
              </p>
            )}

            <p className="mt-7 text-[20px] leading-[1.5] text-paper">
              {confirmation}
            </p>

            <button
              type="button"
              onClick={onDone}
              className="btn-pill mt-10 w-full bg-citron text-[20px] text-ink"
            >
              Take Me In
            </button>
          </motion.div>
        )}
      </div>
    </main>
  );
}
