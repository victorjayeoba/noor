"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QueueListIcon, ChatBubbleOvalLeftEllipsisIcon, Cog6ToothIcon } from "@heroicons/react/24/outline";
import {
  QueueListIcon as QueueSolid,
  ChatBubbleOvalLeftEllipsisIcon as ChatSolid,
  Cog6ToothIcon as CogSolid,
} from "@heroicons/react/24/solid";

// Up next · Chat · Settings. "Up next" was "Today" until 2026-10-25: it shows
// every deadline and the quick wins, not just today's. Chat is "Ask noor": retrieval over your own saves
// (docs/memory.md, phase 2). The tab and screen exist now; the answers come
// with the RAG work. Bookmarks is not a tab: it opens from Settings ("Your
// saves"), and keeps its deadline filter and search.
//
// Outline by default, solid when active: a fill reads as "here" faster than a
// colour change does.

const TABS = [
  { href: "/app", label: "Up next", Icon: QueueListIcon, Active: QueueSolid },
  { href: "/app/chat", label: "Chat", Icon: ChatBubbleOvalLeftEllipsisIcon, Active: ChatSolid },
  { href: "/app/settings", label: "Settings", Icon: Cog6ToothIcon, Active: CogSolid },
];

export function TabBar() {
  const path = usePathname();

  return (
    <nav className="flex items-stretch gap-1 pt-3">
      {TABS.map(({ href, label, Icon, Active }) => {
        const active = href === "/app" ? path === "/app" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className="flex flex-1 flex-col items-center gap-1 py-1"
          >
            {active ? (
              <Active className="size-6 text-paper" />
            ) : (
              <Icon className="size-6 text-muted" />
            )}
            <span
              className={`text-[11px] ${
                active ? "font-semibold text-paper" : "text-muted"
              }`}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
