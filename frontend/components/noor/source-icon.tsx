"use client";

import {
  LinkIcon,
  PhotoIcon,
  PencilIcon,
  PlayCircleIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";
import { BRAND_PATHS } from "@/lib/brand-icons";

// Where a thing came from, at a glance. Brand glyphs where we have one (they
// are instantly recognisable), Heroicons outline for everything else so the
// stroke weight matches the rest of the interface.

const BRAND: Record<string, string> = {
  tiktok: "tiktok",
  instagram: "instagram",
  x: "x",
  youtube: "youtube",
  facebook: "facebook",
  whatsapp: "whatsapp",
};

export function SourceIcon({
  source,
  className,
}: {
  source: string;
  className?: string;
}) {
  const brand = BRAND[source];
  if (brand && BRAND_PATHS[brand]) {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <path d={BRAND_PATHS[brand]} fill="currentColor" />
      </svg>
    );
  }

  const Icon =
    source === "image" ? PhotoIcon
    : source === "note" ? PencilIcon
    : source === "pdf" ? DocumentTextIcon
    : source === "video" ? PlayCircleIcon
    : LinkIcon;

  return <Icon className={className} aria-hidden />;
}
