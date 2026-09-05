"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import owlPng from "@/public/owl.png";

// The brand mark — a generated PNG, not an icon-set glyph.
//
// Source of truth is design/owl-original.png (1152x1365, ~810 KB). The served
// file is that image cropped to its alpha bounding box and resampled to 512px:
// the downscale also averaged away the black fringe the background removal left
// behind. Re-run that from the original rather than editing public/owl.png.
//
// It carries its own colour, so it does NOT follow `currentColor` the way the
// old SVG mark did. On a citron surface it needs a different asset.

export function Owl({ className }: { className?: string }) {
  return (
    <Image
      src={owlPng}
      alt="noor"
      priority
      sizes="140px"
      className={className}
    />
  );
}

// Entrance only — docs/motion.md forbids anything that loops inside the app.
export function OwlEntrance({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", damping: 16, stiffness: 260 }}
      className="flex justify-center"
    >
      <Owl className={className} />
    </motion.div>
  );
}
