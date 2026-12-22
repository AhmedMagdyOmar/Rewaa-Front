import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import type { MetadataRoute } from "next";

/**
 * Lets the site ask Chrome whether this very app is installed (navigator.getInstalledRelatedApps),
 * so the browser does not offer it again. Needs the manifest's absolute URL.
 */
function relatedApps(): Pick<
  MetadataRoute.Manifest,
  "related_applications" | "prefer_related_applications"
> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "");
  if (!appUrl) return {};
  return {
    related_applications: [{ platform: "webapp", url: `${appUrl}/manifest.webmanifest` }],
    prefer_related_applications: false,
  };
}

export default function manifest(): MetadataRoute.Manifest {
  return {
    ...relatedApps(),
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
    // The system launch screen (shown before the page loads) is the "any" icon, a rounded blue
    // tile with transparent corners, centred on background_color: dark, the same navy as the
    // in-app splash (AppSplash), so the hand-over between them is invisible.
    theme_color: THEME_BAR_COLORS.dark,
    background_color: THEME_BAR_COLORS.dark,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
