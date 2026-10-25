import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only "N" badge sat on top of screen titles. Errors still show in
  // the overlay and the terminal; this only hides the corner indicator.
  devIndicators: false,
};

export default nextConfig;
