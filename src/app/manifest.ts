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
    // Opening the app while it is already running brings that window back where the user left
    // it, as a native app does, instead of a second window or a reload of the start page.
    launch_handler: { client_mode: ["focus-existing", "auto"] },
    categories: ["education"],
    orientation: "portrait",
    // Android takes the navigation bar colour (the system buttons at the bottom) from here, once,
    // when the app is installed, and the manifest holds a single colour: dark, so the bar sits
    // well under both themes. The status bar on top follows the page's theme-color meta instead.
    // The system launch screen is the icon on white (the icon's own background); the in-app
    // splash (AppSplash) then takes over in the page's colours.
    theme_color: THEME_BAR_COLORS.dark,
    background_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
