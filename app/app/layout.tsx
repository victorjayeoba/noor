"use client";

import { TabBar } from "@/components/noor/tab-bar";

// Home is the conversation and owns its own composer. The tabs are where you
// browse what the conversation collected. docs/screens.md.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-[100svh] flex-col bg-ink">
      <div className="h-full min-h-0 flex-1 overflow-y-auto">{children}</div>
      <div className="shrink-0 bg-ink px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <TabBar />
      </div>
    </div>
  );
}
