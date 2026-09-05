"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChatBubbleOvalLeftIcon,
  InboxIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import {
  ChatBubbleOvalLeftIcon as ChatSolid,
  InboxIcon as InboxSolid,
  SparklesIcon as SparklesSolid,
} from "@heroicons/react/24/solid";

// Three, not four. Calendar and List only differed by whether a date was known
// — which is a property of the item, not a place it lives — so they are one
// screen with the dated ones stacked on top. docs/screens.md.
//
// Outline by default, solid when active: a fill reads as "here" faster than a
// colour change does.

const TABS = [
  { href: "/app", label: "Chat", Icon: ChatBubbleOvalLeftIcon, Active: ChatSolid },
  { href: "/app/list", label: "List", Icon: InboxIcon, Active: InboxSolid },
  { href: "/app/memory", label: "Memory", Icon: SparklesIcon, Active: SparklesSolid },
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
