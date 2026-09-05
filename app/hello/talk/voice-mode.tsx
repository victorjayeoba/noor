"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Orb, type OrbState } from "@/components/noor/orb";
import { STEPS, type Answers } from "./steps";
import {
  startListening,
  speak,
  cancelSpeech,
  canTranscribe,
  type Listener,
} from "@/lib/voice";

// Voice mode — a conversation, not a form. Noor asks aloud, you answer aloud,
// it moves on by itself. The orb is the whole interface; the caption is a
// subtitle, not the point.
//
// M0 uses browser speech both ways (docs/trd.md §8). M3 swaps lib/voice.ts for
// Cartesia and this file does not change.

const SILENCE_MS = 1900; // pause that means "I've finished answering"

export function VoiceMode({
  onComplete,
  onSwitchToText,
}: {
  onComplete: (answers: Answers) => void;
  onSwitchToText: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<OrbState>("idle");
  const [level, setLevel] = useState(0);
  const [heard, setHeard] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const listener = useRef<Listener | null>(null);
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const answers = useRef<Answers>({});
  const finalText = useRef("");
  const live = useRef(true); // guards async work after unmount

  const step = STEPS[index];
  const line = step.line(answers.current.name ?? "");

  const stopAll = useCallback(() => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = null;
    listener.current?.stop();
    listener.current = null;
    cancelSpeech();
  }, []);

  const advance = useCallback(
    (text: string) => {
      stopAll();
      answers.current = { ...answers.current, [STEPS[index].key]: text.trim() };
      setHeard("");
      finalText.current = "";
      if (index < STEPS.length - 1) setIndex(index + 1);
      else onComplete(answers.current);
    },
    [index, onComplete, stopAll]
  );

  const armSilence = useCallback(() => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = setTimeout(() => {
      if (finalText.current.trim()) advance(finalText.current);
    }, SILENCE_MS);
  }, [advance]);

  // ask, then listen — re-runs per question
  useEffect(() => {
    live.current = true;

    (async () => {
      setPhase("speaking");
      await speak(line);
      if (!live.current) return;

      setPhase("listening");
      if (!canTranscribe()) {
        setNote("This browser can't transcribe yet — tap Type instead.");
      }
      listener.current = await startListening({
        onLevel: setLevel,
        onPartial: (t) => {
          setHeard([finalText.current, t].filter(Boolean).join(" "));
          armSilence();
        },
        onFinal: (t) => {
          finalText.current = [finalText.current, t].filter(Boolean).join(" ");
          setHeard(finalText.current);
          armSilence();
        },
        onError: (m) => setNote(m),
      });
    })();

    return () => {
      live.current = false;
      stopAll();
    };
  }, [index, line, armSilence, stopAll]);

  // leaving the screen must never leave the mic or the voice running
  useEffect(() => stopAll, [stopAll]);

  return (
    <main className="on-dark flex min-h-[100svh] flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <div className="flex gap-1.5">
          {STEPS.map((s, i) => (
            <span
              key={s.key}
              className={`h-[3px] w-8 rounded-full transition-colors duration-300 ${
                i <= index ? "bg-citron" : "bg-line"
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            stopAll();
            onSwitchToText();
          }}
          className="text-[14px] text-muted"
        >
          Type instead
        </button>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center gap-9">
        <Orb level={level} state={phase} className="size-[210px]" />

        <div className="w-full max-w-[26rem]">
          {/* noor's line stays on screen after it is spoken — if you did not
              catch it, you read it. A caption that vanishes forces a replay. */}
          <p className="text-center text-[21px] leading-[1.45] text-paper">
            {line}
          </p>

          {/* what noor is hearing back */}
          <p
            role="status"
            aria-live="polite"
            className="mt-5 min-h-[3em] text-center text-[18px] leading-[1.45] text-citron"
          >
            {heard ||
              (phase === "listening" ? (
                <span className="text-muted">Listening…</span>
              ) : (
                ""
              ))}
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-[26rem]">
        {note && (
          <p className="mb-4 text-center text-[13px] text-muted">{note}</p>
        )}
        <button
          type="button"
          onClick={() => advance(finalText.current || heard)}
          className="btn-pill w-full bg-citron text-[18px] text-ink"
        >
          {index === STEPS.length - 1 ? "That's It" : "Done, Next"}
        </button>
        <button
          type="button"
          onClick={() => advance("")}
          className="mt-4 w-full text-[14px] text-muted"
        >
          Skip this one
        </button>
      </div>
    </main>
  );
}
