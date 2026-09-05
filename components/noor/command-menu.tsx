"use client";

import { useEffect, useRef } from "react";
import {
  PhotoIcon,
  LinkIcon,
  BellAlertIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { COMMANDS, type Command, type CommandId } from "@/lib/commands";

const ICONS: Record<CommandId, typeof PhotoIcon> = {
  photo: PhotoIcon,
  link: LinkIcon,
  remind: BellAlertIcon,
  ask: SparklesIcon,
};

// The + menu. Opens upward from the composer, because on a phone the composer
// is at the bottom and a menu that opens down lands under the keyboard.
export function CommandMenu({
  onPick,
  onClose,
}: {
  onPick: (c: Command) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey);
    // pointerdown, not click: the composer steals focus on mousedown otherwise
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [onClose]);

  return (
    <div
      ref={box}
      role="menu"
      className="absolute bottom-full left-0 z-40 mb-2 w-[19rem] overflow-hidden rounded-[18px] bg-raised p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.5)]"
    >
      {COMMANDS.map((c) => {
        const Icon = ICONS[c.id];
        return (
          <button
            key={c.id}
            type="button"
            role="menuitem"
            onClick={() => onPick(c)}
            className="flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors active:bg-line"
          >
            <Icon className="size-5 shrink-0 text-muted" />
            <span className="min-w-0">
              <span className="block truncate text-[15px] text-paper">
                {c.label}
              </span>
              <span className="block truncate text-[13px] text-muted">
                {c.hint}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
