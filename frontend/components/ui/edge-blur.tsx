"use client";

// From cult-ui `edge-blur` (their site 429s all automated requests; source taken
// from github.com/nolly-studio/cult-ui). Means: content continues past the frame.
// docs/motion.md
//
// Stacked backdrop-filter layers under a gradient mask produce a *progressive*
// blur — a single blurred div gives a hard edge where it stops.

interface EdgeBlurProps {
  position?: "top" | "bottom";
  height?: number;
  className?: string;
}

export function EdgeBlur({
  position = "bottom",
  height = 75,
  className,
}: EdgeBlurProps) {
  const blurLayers = [1, 2, 3, 6, 12];
  const isTop = position === "top";
  const to = isTop ? "bottom" : "top";

  return (
    <div
      className={`pointer-events-none absolute inset-x-0 isolate z-40 ${
        isTop ? "top-0" : "bottom-0"
      } ${className ?? ""}`}
      style={{ height }}
      aria-hidden
    >
      {blurLayers.map((blur) => (
        <div
          key={blur}
          className="absolute inset-0"
          style={{
            backdropFilter: `blur(${blur}px)`,
            WebkitBackdropFilter: `blur(${blur}px)`,
            maskImage: `linear-gradient(to ${to}, black, transparent)`,
            WebkitMaskImage: `linear-gradient(to ${to}, black, transparent)`,
          }}
        />
      ))}
    </div>
  );
}

export const TopBlur = (p: Omit<EdgeBlurProps, "position">) => (
  <EdgeBlur position="top" {...p} />
);
export const BottomBlur = (p: Omit<EdgeBlurProps, "position">) => (
  <EdgeBlur position="bottom" {...p} />
);
