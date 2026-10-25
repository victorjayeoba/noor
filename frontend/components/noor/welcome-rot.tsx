import {
  AcademicCapIcon,
  BanknotesIcon,
  BoltIcon,
  BriefcaseIcon,
  CpuChipIcon,
  FireIcon,
  HomeIcon,
  MapPinIcon,
  MusicalNoteIcon,
  PlayIcon,
  ShoppingBagIcon,
  TicketIcon,
} from "@heroicons/react/24/outline";
import { BRAND_PATHS } from "@/lib/brand-icons";

// Welcome's one image: a saved folder left to rot. A grid of thumbnails, no
// words — the user recognises their own Instagram "Saved" tab before they read
// anything. Newest row at the top; each older row fades further into the
// chalk field, so the screen itself shows what happens to a save nobody acts
// on. Static on purpose: rot is not an event, and docs/motion.md has no
// meaning for it.

const KINDS = [
  FireIcon, BriefcaseIcon, PlayIcon, MapPinIcon,
  BoltIcon, TicketIcon, BanknotesIcon, CpuChipIcon,
  AcademicCapIcon, ShoppingBagIcon, MusicalNoteIcon, HomeIcon,
];
const SOURCES = ["instagram", "tiktok", "x", "instagram", "youtube", "tiktok"];
// newest → oldest. The last rows are almost gone.
const AGE = [1, 0.78, 0.55, 0.36, 0.2, 0.1];
const COLS = 4;

export function RotFolder({ className }: { className?: string }) {
  return (
    <div className={`overflow-hidden ${className ?? ""}`} aria-hidden>
      <div className="mx-auto grid max-w-[28rem] grid-cols-4 gap-1">
        {AGE.flatMap((opacity, row) =>
          Array.from({ length: COLS }, (_, col) => {
            const i = row * COLS + col;
            // a stride that is coprime with 12 so neighbours never repeat
            const Kind = KINDS[(i * 5) % KINDS.length];
            const source = SOURCES[(i * 7) % SOURCES.length];
            return (
              <div
                key={i}
                style={{ opacity }}
                className="relative flex aspect-square items-center justify-center rounded-[4px] bg-ink"
              >
                <Kind className="size-[38%] text-chalk" strokeWidth={1.5} />
                <svg
                  viewBox="0 0 24 24"
                  className="absolute right-[8%] top-[8%] size-[16%] fill-chalk/60"
                >
                  <path d={BRAND_PATHS[source]} />
                </svg>
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
