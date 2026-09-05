"use client";

// "You are talking" — driven by real mic amplitude from lib/voice.ts, not a
// canned animation. A fake waveform that moves while you are silent is the
// fastest way to make a voice UI feel broken.

export function VoiceBars({
  levels,
  className,
}: {
  levels: number[];
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-[3px] ${className ?? ""}`} aria-hidden>
      {levels.map((l, i) => (
        <span
          key={i}
          className="w-[3px] rounded-full bg-citron"
          style={{
            // floor keeps a resting line visible during pauses
            height: `${Math.max(3, l * 26)}px`,
            opacity: 0.35 + l * 0.65,
            transition: "height 80ms linear, opacity 80ms linear",
          }}
        />
      ))}
    </div>
  );
}

export const BAR_COUNT = 22;
export const emptyLevels = () => new Array(BAR_COUNT).fill(0) as number[];
