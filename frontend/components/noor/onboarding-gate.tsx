"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignedOut } from "@/lib/api";
import { me } from "@/lib/auth";
import type { Me } from "@shared/types";

// /welcome/* sits outside the /app layout, so it carries its own small gate:
// signed out → /join, already onboarded → /app. Returns the user once they
// belong here, "down" if the API is unreachable, null while checking.
export function useOnboardingGate(): Me | "down" | null {
  const router = useRouter();
  const [state, setState] = useState<Me | "down" | null>(null);

  useEffect(() => {
    let live = true;
    me()
      .then((u) => {
        if (!live) return;
        if (u.onboarded) router.replace("/app");
        else setState(u);
      })
      .catch((e) => {
        if (!live) return;
        if (e instanceof SignedOut) router.replace("/join");
        else setState("down");
      });
    return () => {
      live = false;
    };
  }, [router]);

  return state;
}

/** What a gated page renders until the gate opens. */
export function OnboardingHold({ down }: { down: boolean }) {
  if (!down) return <main className="min-h-[100svh] bg-ink" />;
  return (
    <main className="flex min-h-[100svh] flex-col items-center justify-center gap-3 bg-ink px-8 text-center">
      <p className="text-[15px] text-muted">Can&apos;t reach Noor right now.</p>
      <button type="button" onClick={() => window.location.reload()} className="text-[15px] text-paper underline underline-offset-4">
        Try again
      </button>
    </main>
  );
}
