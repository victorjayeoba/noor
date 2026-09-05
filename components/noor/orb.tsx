"use client";

import { useId, type ReactNode } from "react";

// The voice orb — citron and mint bleeding through each other, like two inks
// dropped in water, under a fine even grain.
//
// The spill is feTurbulence + feDisplacementMap at a MODERATE frequency: it
// pushes the boundary between the two colours into organic filaments instead of
// leaving them as tidy concentric rings. Too low a frequency and it becomes
// smoke (crude); too high and the colours just stay put.
//
// The noise field itself is static — the blobs drift underneath it, which is
// far cheaper than re-computing turbulence per frame and looks the same. The
// grain layer on top is static too: grain that crawls reads as video noise.

export type OrbState = "idle" | "listening" | "speaking" | "thinking";

export function Orb({
  level,
  state,
  className,
  children,
}: {
  level: number;
  state: OrbState;
  className?: string;
  children?: ReactNode;
}) {
  const uid = useId().replace(/:/g, "");
  const dim = state === "idle";

  // Listening tracks the real microphone. Speaking has no amplitude to read, so
  // the mixing simply runs faster — the two states never look alike.
  const energy =
    state === "listening" ? level : state === "speaking" ? 0.2 : 0;
  const rate = state === "speaking" ? 0.5 : state === "thinking" ? 0.75 : 1;

  return (
    <div
      className={`relative grid place-items-center ${className ?? ""}`}
      style={{
        transform: `scale(${1 + energy * 0.11})`,
        transition: "transform 100ms ease-out",
      }}
    >
      {/* bloom just outside the edge */}
      <span
        aria-hidden
        className="absolute rounded-full blur-2xl"
        style={{
          inset: "-8%",
          background:
            "radial-gradient(circle at 42% 38%, #FAFC9C 0%, #8FE3C4 70%, transparent 100%)",
          opacity: dim ? 0.1 : 0.18 + energy * 0.3,
          transition: "opacity 200ms linear",
        }}
      />

      <svg
        aria-hidden
        viewBox="0 0 200 200"
        className="absolute inset-0 size-full"
        style={{ opacity: dim ? 0.78 : 0.95 + energy * 0.05 }}
      >
        <defs>
          <clipPath id={`clip-${uid}`}>
            <circle cx="100" cy="100" r="100" />
          </clipPath>

          {/* the spill */}
          <filter id={`mix-${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.022 0.028"
              numOctaves={3}
              seed={9}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={26}
              xChannelSelector="R"
              yChannelSelector="G"
            />
            <feGaussianBlur stdDeviation={2.5} />
          </filter>

          {/* the grain */}
          <filter id={`grain-${uid}`}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.9"
              numOctaves={2}
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>

          <radialGradient id={`citron-${uid}`}>
            <stop offset="0%" stopColor="#FDFFC4" />
            <stop offset="55%" stopColor="#FAFC9C" />
            <stop offset="100%" stopColor="#FAFC9C" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`mint-${uid}`}>
            <stop offset="0%" stopColor="#8FE3C4" />
            <stop offset="60%" stopColor="#8FE3C4" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#8FE3C4" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`cream-${uid}`}>
            <stop offset="0%" stopColor="#FFFFF0" />
            <stop offset="100%" stopColor="#FFFFF0" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g clipPath={`url(#clip-${uid})`}>
          {/* milky base so the mix reads as lit, not as a hole */}
          <circle cx="100" cy="100" r="100" fill="#D8ECBE" />

          <g filter={`url(#mix-${uid})`}>
            <ellipse
              className="orb-a"
              cx="72"
              cy="74"
              rx="86"
              ry="80"
              fill={`url(#citron-${uid})`}
              style={{ animationDuration: `${11 * rate}s` }}
            />
            <ellipse
              className="orb-b"
              cx="132"
              cy="140"
              rx="92"
              ry="84"
              fill={`url(#mint-${uid})`}
              style={{ animationDuration: `${14 * rate}s` }}
            />
            <ellipse
              className="orb-c"
              cx="104"
              cy="56"
              rx="58"
              ry="50"
              fill={`url(#cream-${uid})`}
              style={{
                animationDuration: `${18 * rate}s`,
                opacity: 0.55 + energy * 0.45,
              }}
            />
          </g>

          {/* grain, inside the clip so the edge stays clean */}
          <rect
            width="200"
            height="200"
            filter={`url(#grain-${uid})`}
            style={{ mixBlendMode: "overlay", opacity: dim ? 0.3 : 0.42 }}
          />
        </g>
      </svg>

      {/* feathered rim, so the disc does not end on a hard cut */}
      <span
        aria-hidden
        className="absolute inset-0 rounded-full"
        style={{ boxShadow: "inset 0 0 24px rgba(255,255,255,0.4)" }}
      />

      <div className="relative">{children}</div>
    </div>
  );
}
