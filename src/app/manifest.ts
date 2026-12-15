import type { MetadataRoute } from "next";

// Matches --primary in globals.css.
const BRAND_BLUE = "#007fff";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "رواء",
    short_name: "رواء",
    description: "منصة رواء التعليمية",
    lang: "ar",
    dir: "rtl",
    // "/" resolves the user's locale and role: students -> /student-dashboard,
    // staff -> /dashboard, signed-out -> login. Query is harmless (analytics only).
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: BRAND_BLUE,
    background_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
