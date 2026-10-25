"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SunIcon, BookmarkIcon, Cog6ToothIcon } from "@heroicons/react/24/outline";
import {
  SunIcon as SunSolid,
  BookmarkIcon as BookmarkSolid,
  Cog6ToothIcon as CogSolid,
} from "@heroicons/react/24/solid";

// Today · Bookmarks · Settings — product.md "Screens". Chat is not a tab in v1;
// deadlines are a filter inside Bookmarks, not a fourth tab.
//
// Outline by default, solid when active: a fill reads as "here" faster than a
// colour change does.

const TABS = [
  { href: "/app", label: "Today", Icon: SunIcon, Active: SunSolid },
  { href: "/app/bookmarks", label: "Bookmarks", Icon: BookmarkIcon, Active: BookmarkSolid },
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
