"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import MarqueeAlongSvgPath from "@/components/fancy/blocks/marquee-along-svg-path";
import Typewriter from "@/components/fancy/text/typewriter";
import { BorderBeamButton } from "@/components/ui/border-beam-button";
import { BRAND_PATHS } from "@/lib/brand-icons";

const TAGLINE = "Save anything. Miss nothing.";

// Welcome — docs/screens.md §1. Three things only: the mark, the scatter, the way in.
// Inverted surface: citron field, ink type. 19.5:1 either direction.

// The loop path from the fancycomponents demo, verbatim with its viewBox. The
// curl is the whole point — the ribbon crosses over itself, which is what makes
// it read as a tangle rather than a arc.
const SCATTER_PATH =
  "M1 209.434C58.5872 255.935 387.926 325.938 482.583 209.434C600.905 63.8051 525.516 -43.2211 427.332 19.9613C329.149 83.1436 352.902 242.723 515.041 267.302C644.752 286.966 943.56 181.94 995 156.5";

const SCATTER = [
  "instagram",
  "tiktok",
  "whatsapp",
  "x",
  "youtube",
  "facebook",
  "telegram",
  "googlechrome",
] as const;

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
    <main className="flex h-[100svh] flex-col overflow-hidden bg-citron text-ink">
      {/* the mark */}
      <header className="flex min-h-0 flex-1 flex-col justify-center px-6 pt-[env(safe-area-inset-top)] text-center">
        <p className="text-[15px] font-medium tracking-[0.12em] text-on-citron-mute">
          Welcome to
        </p>
        <Wordmark animate={!reduce} />
        {/* the tagline types itself in. Typewriter ships no reduced-motion
            guard of its own, so it gets one here. loop={false} — it is a
            statement, not a rotator. */}
        <p className="mt-5 min-h-[1.4em] text-[20px] font-medium tracking-[-0.01em] text-on-citron">
          {reduce ? (
            TAGLINE
          ) : (
            <Typewriter
              text={TAGLINE}
              as="span"
              speed={45}
              initialDelay={350}
              loop={false}
              cursorChar="_"
              cursorClassName="ml-0.5 text-on-citron-mute"
            />
          )}
        </p>
      </header>

      {/* the scatter — where your things live now. the tangle IS the argument.
          `responsive` is required: items are placed with CSS offset-path, which
          reads the `d` string in raw pixels, so the viewBox alone won't scale
          them. Tiles are authored large because responsive scales children too —
          at 390px wide the factor is 996/390 ≈ 0.39. */}
      <div className="relative h-[210px] shrink-0 sm:h-[280px]" aria-hidden>
        <MarqueeAlongSvgPath
          path={SCATTER_PATH}
          viewBox="0 0 996 330"
          baseVelocity={8}
          repeat={2}
          slowdownOnHover
          draggable
          dragSensitivity={0.1}
          grabCursor
          responsive
          // translate sits on the outer wrapper; `responsive` writes its scale
          // transform to the inner container, so the two do not fight
          className="h-full w-full scale-105"
        >
          {SCATTER.map((name) => (
            <div
              key={name}
              className="flex size-24 items-center justify-center rounded-[14px] bg-ink"
            >
              <svg viewBox="0 0 24 24" className="size-12 fill-citron" aria-hidden>
                <path d={BRAND_PATHS[name]} />
              </svg>
            </div>
          ))}
        </MarqueeAlongSvgPath>
      </div>

      {/* the way in */}
      {/* extra bottom padding so main's overflow-hidden (needed by the marquee)
          does not clip the beam's glow */}
      <footer className="shrink-0 px-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        {/* cult-ui BorderBeamButton. Their wrapper defaults to `w-fit`, so the
            full-width pill needs borderBeamClassName to override it, and the
            shadcn Button underneath needs h-auto to escape its `h-8` size class.
            colorVariant "sunset" over the default rainbow — citron and ink are
            the only hues this product has. `theme` is left at its 'dark'
            default: it describes the surface the beam sits on, which is the ink
            pill, not the citron page. Setting it to "light" dims the glow away
            to nothing. */}
        <BorderBeamButton
          render={<Link href="/join" />}
          beamSize="md"
          colorVariant="sunset"
          active={!reduce}
          borderRadius={999}
          borderBeamClassName="w-full"
          className="btn-pill h-auto w-full bg-ink text-[22px] text-citron hover:bg-ink"
        >
          Get Started
        </BorderBeamButton>
      </footer>
    </main>
  );
}
