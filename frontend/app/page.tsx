"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BorderBeamButton } from "@/components/ui/border-beam-button";
import { RotFolder } from "@/components/noor/welcome-rot";

const TAGLINE = "Stop forgetting what you save.";

// Welcome — docs/screens.md §1. Three things only: the mark, the rot, the way in.
// Inverted surface: chalk field, ink type. 19.5:1 either direction.

// The two o's periodically become things you look through. noor means light,
// and the product's job is seeing something so you don't have to.
const LENSES = [
  // aperture
  <>
    <circle cx="50" cy="50" r="41" fill="none" stroke="currentColor" strokeWidth="17" />
    <circle cx="50" cy="50" r="13" fill="currentColor" />
  </>,
  // ringed planet
  <>
    <circle cx="50" cy="50" r="36" fill="currentColor" />
    <ellipse
      cx="50"
      cy="50"
      rx="58"
      ry="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="12"
      transform="rotate(-22 50 50)"
    />
  </>,
];

function LensO({ lens, delay }: { lens: number | null; delay: number }) {
  return (
    <span className="relative inline-block">
      {/* the letter keeps its box, so swapping never reflows the wordmark */}
      <span className={lens !== null ? "opacity-0" : undefined}>o</span>
      <AnimatePresence>
        {lens !== null && (
          <motion.svg
            key={lens}
            viewBox="0 0 100 100"
            // measured from the baseline, not the top: the line box carries
            // ascender slack, so top-relative values drift with line-height
            className="absolute bottom-[0.16em] left-1/2 h-[0.56em] w-[0.56em] -translate-x-1/2 overflow-visible"
            initial={{ scale: 0.3, rotate: -70, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            exit={{ scale: 0.3, rotate: 70, opacity: 0 }}
            transition={{ type: "spring", damping: 12, stiffness: 320, delay }}
            aria-hidden
          >
            {LENSES[lens]}
          </motion.svg>
        )}
      </AnimatePresence>
    </span>
  );
}

function Wordmark({ animate }: { animate: boolean }) {
  const [lens, setLens] = useState<number | null>(null);

  useEffect(() => {
    if (!animate) return;
    let round = 0;
    let hide: ReturnType<typeof setTimeout>;
    const cycle = setInterval(() => {
      setLens(round % LENSES.length);
      round += 1;
      hide = setTimeout(() => setLens(null), 1700);
    }, 4600);
    return () => {
      clearInterval(cycle);
      clearTimeout(hide);
    };
  }, [animate]);

  return (
    <h1 className="font-display text-[clamp(4.5rem,27vw,10rem)] font-semibold leading-[0.9] tracking-[-0.03em]">
      <span className="sr-only">noor</span>
      <span aria-hidden>
        n<LensO delay={0} lens={lens} />
        <LensO delay={0.09} lens={lens} />r
      </span>
    </h1>
  );
}

export default function Welcome() {
  const reduce = useReducedMotion();

  return (
    <main className="flex h-[100svh] flex-col overflow-hidden bg-chalk text-ink">
      {/* the mark */}
      <header className="shrink-0 px-6 pt-[max(3rem,env(safe-area-inset-top))] text-center">
        <p className="text-[15px] font-medium tracking-[0.12em] text-on-chalk-mute">
          Welcome to
        </p>
        <Wordmark animate={!reduce} />
        <p className="mt-4 text-[20px] font-medium tracking-[-0.01em] text-on-chalk">
          {TAGLINE}
        </p>
      </header>

      {/* the rot — your saved folder, no words. It runs off the bottom of the
          screen on purpose: there is always more in there than you remember. */}
      <RotFolder className="mt-8 min-h-0 flex-1 px-6" />

      {/* the way in */}
      {/* extra bottom padding so main's overflow-hidden does not clip the
          beam's glow */}
      <footer className="shrink-0 px-6 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        {/* cult-ui BorderBeamButton. Their wrapper defaults to `w-fit`, so the
            full-width pill needs borderBeamClassName to override it, and the
            shadcn Button underneath needs h-auto to escape its `h-8` size class.
            colorVariant "mono" — chalk and ink are the only hues this product
            has. `theme` is pinned to "dark" (the wrapper defaults to "auto",
            which resolves differently on server and client — a hydration
            mismatch): it describes the ink pill, not the chalk page. The pill
            renders a Link, so nativeButton is false. */}
        <BorderBeamButton
          render={<Link href="/join" />}
          beamSize="md"
          colorVariant="mono"
          theme="dark"
          nativeButton={false}
          active={!reduce}
          borderRadius={999}
          borderBeamClassName="w-full"
          className="btn-pill h-auto w-full bg-ink text-[22px] text-chalk hover:bg-ink"
        >
          Get Started
        </BorderBeamButton>
      </footer>
    </main>
  );
}
