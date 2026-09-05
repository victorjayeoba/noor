"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { Orb, type OrbState } from "./orb";
import {
  startListening,
  speak,
  cancelSpeech,
  canTranscribe,
  type Listener,
} from "@/lib/voice";

// Live voice conversation — the orb from onboarding, kept for the app.
//
// Distinct from the composer's mic: that dictates into the text box and you
// send it yourself. This is hands-free — Noor listens, answers aloud, and
// listens again. You never touch the screen.
//
// M0 uses browser speech both ways (docs/trd.md §8). M3 swaps lib/voice.ts for
// Cartesia and nothing here changes.

const SILENCE_MS = 1600; // pause that means "I've finished talking"

export function VoiceChat({
  onClose,
  onSay,
}: {
  onClose: () => void;
  /** hand an utterance to the same pipeline the text box uses */
  onSay: (text: string) => Promise<string>;
}) {
  const [phase, setPhase] = useState<OrbState>("idle");
  const [level, setLevel] = useState(0);
  const [caption, setCaption] = useState("");
  const [note, setNote] = useState<string | null>(null);

  const listener = useRef<Listener | null>(null);
  const silence = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heard = useRef("");
  const live = useRef(true);

  const stopAll = useCallback(() => {
    if (silence.current) clearTimeout(silence.current);
    silence.current = null;
    listener.current?.stop();
    listener.current = null;
    cancelSpeech();
  }, []);

  const listen = useCallback(async () => {
    if (!live.current) return;
    heard.current = "";
    setPhase("listening");

    const submit = async () => {
      const said = heard.current.trim();
      if (!said || !live.current) return;

      listener.current?.stop();
      listener.current = null;
      setPhase("thinking");

      const reply = await onSay(said);
      if (!live.current) return;

      setCaption(reply);
      setPhase("speaking");
      await speak(reply);
      if (!live.current) return;

      void listen(); // hand the turn back without being asked
    };

    const arm = () => {
      if (silence.current) clearTimeout(silence.current);
      silence.current = setTimeout(submit, SILENCE_MS);
    };

    listener.current = await startListening({
      onLevel: setLevel,
      onPartial: (t) => {
        setCaption([heard.current, t].filter(Boolean).join(" "));
        arm();
      },
      onFinal: (t) => {
        heard.current = [heard.current, t].filter(Boolean).join(" ");
        setCaption(heard.current);
        arm();
      },
      onError: (m) => setNote(m),
    });
  }, [onSay]);

  useEffect(() => {
    live.current = true;
    if (!canTranscribe()) setNote("This browser can't listen yet — type instead.");
    void listen();
    return () => {
      live.current = false;
      stopAll();
    };
  }, [listen, stopAll]);

  const hint =
    phase === "listening" ? "Listening…"
    : phase === "thinking" ? "Thinking…"
    : phase === "speaking" ? "" : "";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            stopAll();
            onClose();
          }}
          aria-label="End voice chat"
          className="grid size-11 place-items-center rounded-full bg-raised"
        >
          <XMarkIcon className="size-6 text-paper" />
        </button>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-12">
        <Orb level={level} state={phase} className="size-[250px]" />

        <p
          role="status"
          aria-live="polite"
          className={`min-h-[4.5em] max-w-[26rem] text-center text-[20px] leading-[1.45] ${
            phase === "speaking" ? "text-paper" : "text-muted"
          }`}
        >
          {caption || hint}
        </p>
      </div>

      {note && <p className="text-center text-[13px] text-muted">{note}</p>}
    </div>
  );
}
