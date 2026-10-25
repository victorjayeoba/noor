import Link from "next/link";
import { SourceIcon } from "@/components/noor/source-icon";
import { Owl } from "@/components/noor/owl";

// Welcome — docs/screens.md §1. Everything you save, on any app, goes into
// noor: the four platform marks flow down into the owl.
// docs/superpowers/specs/2026-10-25-soft-dark-redesign-design.md §4
//
// An illustration, not live UI: aria-hidden + inert (the section carries its
// own label). Static: no motion on this screen. Logos stay white — rule 3.

const SOURCES = ["instagram", "tiktok", "youtube", "x"] as const;

// Centres of the four logo columns (grid-cols-4: 1/8, 3/8, 5/8, 7/8 of the
// width). Each line leaves its logo straight down, then bends into the owl.
const STARTS = [12.5, 37.5, 62.5, 87.5];

export default function Welcome() {
  return (
    <main className="flex h-[100svh] flex-col overflow-hidden bg-ink px-6 text-paper">
      <header className="shrink-0 pt-[max(4rem,env(safe-area-inset-top))]">
        <h1 className="text-[44px] font-semibold leading-none tracking-[-0.03em]">noor</h1>
        <p className="mt-3 text-[17px] text-muted">Save anything. Miss nothing.</p>
      </header>

      <section
        aria-label="What you save on Instagram, TikTok, YouTube and X goes into noor"
        className="flex min-h-0 flex-1 flex-col justify-center"
      >
        <div aria-hidden inert>
          {/* where you save */}
          <div className="grid grid-cols-4">
            {SOURCES.map((s) => (
              <div key={s} className="flex justify-center">
                <span className="flex size-14 items-center justify-center rounded-full bg-raised">
                  <SourceIcon source={s} className="size-6 text-paper" />
                </span>
              </div>
            ))}
          </div>

          {/* it all flows into noor: solid, soft, round-capped, one drawing */}
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="h-16 w-full">
            {STARTS.map((x) => (
              <path
                key={x}
                d={`M ${x} 2 C ${x} 24, 50 16, 50 40`}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="text-paper/25"
              />
            ))}
          </svg>

          {/* the destination */}
          <Owl className="mx-auto -mt-1 h-auto w-40" />
        </div>
      </section>

      <footer className="shrink-0 pt-6 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
        <Link href="/join" className="btn-pill min-h-14 w-full bg-chalk text-[18px] text-on-chalk">
          Get started
        </Link>
        <Link
          href="/join?mode=in"
          className="mt-4 block text-center text-[15px] text-muted underline-offset-4 hover:underline"
        >
          I have an account
        </Link>
      </footer>
    </main>
  );
}
