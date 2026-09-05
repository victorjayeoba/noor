"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRightIcon } from "@heroicons/react/24/outline";
import Typewriter from "@/components/fancy/text/typewriter";
import { STEPS, type Answers } from "./steps";

// Text mode — docs/screens.md §4. One question at a time, typed or tapped.
// No microphone here: the user chose quiet, and a stepper with a mic in it is
// neither one mode nor the other.

/** Typewriter exposes no onComplete, so derive when the line lands. */
function useLineDone(text: string, animate: boolean, speed = 38, delay = 500) {
  const [done, setDone] = useState(!animate);
  useEffect(() => {
    if (!animate) {
      setDone(true);
      return;
    }
    setDone(false);
    const t = setTimeout(() => setDone(true), delay + text.length * speed);
    return () => clearTimeout(t);
  }, [text, animate, speed, delay]);
  return done;
}

export function TextMode({
  onComplete,
  onSwitchToVoice,
}: {
  onComplete: (answers: Answers) => void;
  onSwitchToVoice: () => void;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const step = STEPS[index];
  const line = step.line(answers.name ?? "");
  const lineDone = useLineDone(line, !reduce);

  function commit(text: string) {
    const next = { ...answers, [step.key]: text.trim() };
    setAnswers(next);
    setValue("");
    if (index < STEPS.length - 1) setIndex(index + 1);
    else onComplete(next);
  }

  function tapChip(chip: string) {
    if (step.starters) setValue(chip);
    else setValue((v) => (v.trim() ? `${v.replace(/,\s*$/, "")}, ${chip}` : chip));
    inputRef.current?.focus();
  }

  return (
    <main className="on-dark flex min-h-[100svh] flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onSwitchToVoice}
            className="text-[14px] text-citron"
          >
            Use voice instead
          </button>
          <button
            type="button"
            onClick={() => commit("")}
            className="text-[14px] text-muted"
          >
            Skip
          </button>
        </div>

        {/* a four-step flow with no sense of length is quietly stressful */}
        <div className="mt-3 flex gap-1.5">
          {STEPS.map((s, i) => (
            <span
              key={s.key}
              className={`h-[3px] flex-1 rounded-full transition-colors duration-300 ${
                i <= index ? "bg-citron" : "bg-line"
              }`}
            />
          ))}
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col justify-center py-10">
        <p className="min-h-[4.2em] text-[24px] leading-[1.4] text-paper">
          {reduce ? (
            line
          ) : (
            <Typewriter
              key={step.key}
              text={line}
              as="span"
              speed={38}
              initialDelay={500}
              loop={false}
              cursorChar="_"
              cursorClassName="ml-0.5 text-muted"
            />
          )}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) commit(value);
          }}
          className="mt-8"
        >
          <div className="flex items-center gap-1 rounded-md bg-raised pr-2 ring-1 ring-transparent transition-shadow focus-within:ring-citron">
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={step.placeholder}
              autoComplete="off"
              aria-label={line}
              className="min-w-0 flex-1 bg-transparent px-5 py-[0.95rem] text-[17px] text-paper outline-none placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={!value.trim()}
              aria-label="Continue"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-citron text-ink transition-opacity disabled:opacity-25"
            >
              <ArrowRightIcon className="size-5" />
            </button>
          </div>
        </form>

        {/* chips arrive only after noor stops speaking — during the typewriter
            they read as clutter */}
        <div className="mt-5 flex flex-wrap gap-2">
          <AnimatePresence>
            {lineDone &&
              step.chips.map((chip, i) => (
                <motion.button
                  key={chip}
                  type="button"
                  onClick={() => tapChip(chip)}
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : i * 0.04, duration: 0.22 }}
                  className="rounded-full bg-raised px-4 py-2 text-[14px] text-muted transition-colors hover:text-paper"
                >
                  {step.starters ? chip.replace(/\s*$/, "…") : chip}
                </motion.button>
              ))}
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
