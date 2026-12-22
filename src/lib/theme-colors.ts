/** Page background per theme (--background in globals.css). The phone's status and navigation
 *  bars take this colour, so the installed app runs edge to edge instead of between two
 *  brand-blue bands. Kept outside the client components so server files (layout, manifest)
 *  can read the values. */
export const THEME_BAR_COLORS = { light: "#f8f9ff", dark: "#0b1120" } as const;
