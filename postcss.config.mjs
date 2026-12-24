import colorMixFallback from "./scripts/postcss-color-mix-fallback.mjs";
import viewportUnitsFallback from "./scripts/postcss-viewport-units-fallback.mjs";

const config = {
  plugins: [
    ["@tailwindcss/postcss", {}],
    // After Tailwind: translucent colours (bg-primary/10…) for browsers without color-mix().
    colorMixFallback(),
    // Full-height pages and sheets (min-h-dvh, max-h-[88dvh]…) for browsers without dvh.
    viewportUnitsFallback(),
  ],
};

export default config;
