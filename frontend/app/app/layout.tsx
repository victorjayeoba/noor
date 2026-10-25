"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TabBar } from "@/components/noor/tab-bar";
import { SignedOut } from "@/lib/api";
import { me, updateMe } from "@/lib/auth";

// The gate. Every /app/* page sits behind me(): signed out → /join, not
// onboarded → /welcome. Nothing renders until the answer is in, so no screen
// ever flashes data it should not have. Push is never registered here — only
// from a tap in onboarding or Settings.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "in" | "down">("checking");

  useEffect(() => {
    let live = true;
    me()
      .then((u) => {
        if (!live) return;
        if (!u.onboarded) return router.replace("/welcome");
        // Users travel, and streaks follow them.
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz && tz !== u.timezone) updateMe({ timezone: tz }).catch(() => {});
        setState("in");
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

  if (state === "down")
    return (
      <div className="flex h-[100svh] flex-col items-center justify-center gap-3 bg-ink px-8 text-center">
        <p className="text-[15px] text-muted">Can&apos;t reach Noor right now.</p>
        <button type="button" onClick={() => window.location.reload()} className="text-[15px] text-paper underline underline-offset-4">
          Try again
        </button>
      </div>
    );

  if (state === "checking") return <div className="h-[100svh] bg-ink" />;

  return (
    <div className="flex h-[100svh] flex-col bg-ink">
      <div className="h-full min-h-0 flex-1 overflow-y-auto">{children}</div>
      <div className="shrink-0 bg-ink px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <TabBar />
      </div>
    </div>
  );
}
