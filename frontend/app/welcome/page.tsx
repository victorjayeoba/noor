"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SignedOut } from "@/lib/api";
import { updateMe } from "@/lib/auth";
import { INTERESTS, type Interest } from "@shared/types";
import { OnboardingHold, useOnboardingGate } from "@/components/noor/onboarding-gate";

// Interests — the one onboarding question that earns its place. It feeds
// Today's ranking (a WHERE clause), so it is functional, not a survey.
// Picked chips are paper, not chalk: the screen's one yellow is Continue.

const MIN = 3;
const MAX = 5;

export default function Interests() {
  const router = useRouter();
  const user = useOnboardingGate();
  const [picked, setPicked] = useState<Interest[] | null>(null); // null = untouched, use saved
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user === null || user === "down") return <OnboardingHold down={user === "down"} />;

  const sel = picked ?? user.interests;
  const full = sel.length >= MAX;

  function toggle(i: Interest) {
    if (sel.includes(i)) setPicked(sel.filter((x) => x !== i));
    else if (!full) setPicked([...sel, i]);
  }

  async function next() {
    setSaving(true);
    setError(null);
    try {
      await updateMe({ interests: sel });
      router.push("/welcome/first-save");
    } catch (e) {
      if (e instanceof SignedOut) return router.replace("/join");
      setError("Couldn't reach noor. Try again.");
      setSaving(false);
    }
  }

  const hint =
    sel.length < MIN ? `Pick ${MIN - sel.length} more.` : full ? "That's five — the most." : `${sel.length} picked.`;

  return (
    <main className="on-dark flex min-h-[100svh] flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col">
        <h1 className="font-display text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-paper">
          what do you save?
        </h1>
        <p className="mt-3 text-[17px] leading-[1.5] text-muted">
          Pick 3 to 5. I&apos;ll put these first when I decide what matters today.
        </p>

        <div role="group" aria-label="Interests" className="mt-8 flex flex-wrap gap-2">
          {INTERESTS.map((i) => {
            const on = sel.includes(i);
            return (
              <button
                key={i}
                type="button"
                aria-pressed={on}
                disabled={!on && full}
                onClick={() => toggle(i)}
                className={`btn-pill text-[17px] ${on ? "bg-paper text-ink" : "bg-raised text-paper disabled:opacity-35"}`}
              >
                {i}
              </button>
            );
          })}
        </div>

        <p aria-live="polite" className="tabular mt-5 text-[14px] text-muted">
          {hint}
        </p>

        <div className="mt-auto pt-10">
          {error && <p className="mb-3 text-center text-[14px] text-alert">{error}</p>}
          <button
            type="button"
            onClick={next}
            disabled={sel.length < MIN || sel.length > MAX || saving}
            className="btn-pill min-h-14 w-full bg-chalk text-[20px] text-ink disabled:opacity-35"
          >
            {saving ? "Saving…" : "Continue"}
          </button>
        </div>
      </div>
    </main>
  );
}
