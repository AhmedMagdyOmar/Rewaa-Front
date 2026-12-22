import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import type { MetadataRoute } from "next";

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
    // Status/navigation bars while the app starts: the page background, not brand blue, so the
    // app looks edge to edge. The system launch screen is the icon on white (the icon's own
    // background); the in-app splash (AppSplash) then takes over in the page's colours.
    theme_color: THEME_BAR_COLORS.light,
    background_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
