"use client";

import Link from "next/link";
import { Owl } from "./owl";

// Empty states. A blank screen reads as broken; it should read as "there is
// genuinely nothing here, and that is fine" — and then say what would put
// something in it.
//
// Centred in the available height rather than pinned to the top, so the space
// looks deliberate instead of unfilled.

export function Empty({
  title,
  line,
  action,
}: {
  title: string;
  line: string;
  action?: { label: string; href: string };
}) {
  return (
    <div className="flex min-h-[52svh] flex-col items-center justify-center px-8 text-center">
      <Owl className="size-16 text-citron/35" />
      <p className="mt-6 font-display text-[24px] font-semibold text-paper">
        {title}
      </p>
      <p className="mt-2 max-w-[19rem] text-[15px] leading-[1.5] text-muted">
        {line}
      </p>
      {action && (
        <Link href={action.href} className="btn-pill mt-7 bg-citron text-[16px] text-ink">
          {action.label}
        </Link>
      )}
    </div>
  );
}
