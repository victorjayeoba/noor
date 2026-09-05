"use client";

import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import Typewriter from "@/components/fancy/text/typewriter";
import { OwlEntrance } from "@/components/noor/owl";
import { setVoiceEnabled } from "@/lib/prefs";

// Voice consent — docs/screens.md §3. Gets the audio gesture out of the way
// before the conversation, so nothing interrupts it later. Both paths lead to
// the same screen; the choice only decides whether Cartesia TTS runs.
//
// This is the first time Noor speaks, so it is the first typewriter in the
// product — docs/motion.md: typewriter means noor is speaking.

const LINE = "I can talk, if you'd rather listen. Or we can keep this quiet.";

export default function Hello() {
  const router = useRouter();
  const reduce = useReducedMotion();

  function choose(voice: boolean) {
    setVoiceEnabled(voice);
    router.push("/hello/talk");
  }

  return (
    <main className="on-dark flex min-h-[100svh] flex-col justify-center bg-ink px-6 py-12">
      <div className="mx-auto w-full max-w-[26rem] text-center">
        <OwlEntrance className="h-auto w-[124px]" />

        <p className="mt-9 min-h-[3.2em] text-[22px] leading-[1.45] text-paper">
          {reduce ? (
            LINE
          ) : (
            <Typewriter
              text={LINE}
              as="span"
              speed={42}
              initialDelay={700}
              loop={false}
              cursorChar="_"
              cursorClassName="ml-0.5 text-muted"
            />
          )}
        </p>

        {/* the buttons fade in early and never gate on the typing finishing —
            waiting three seconds to be allowed to tap is not a nice welcome */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduce ? 0 : 0.65, duration: 0.35 }}
          className="mt-10"
        >
          <button
            type="button"
            onClick={() => choose(true)}
            className="btn-pill w-full bg-citron text-[20px] text-ink"
          >
            Let Noor Speak
          </button>

          <button
            type="button"
            onClick={() => choose(false)}
            className="mt-5 w-full text-[16px] text-muted underline underline-offset-4"
          >
            Keep it quiet
          </button>
        </motion.div>
      </div>
    </main>
  );
}
