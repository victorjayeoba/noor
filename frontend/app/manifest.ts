import type { MetadataRoute } from "next";

// Installability only — iOS push needs the PWA on the home screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Noor",
    short_name: "Noor",
    description: "Stop forgetting what you save.",
    start_url: "/app",
    display: "standalone",
    background_color: "#212121",
    theme_color: "#212121",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
