import colorMixFallback from "./scripts/postcss-color-mix-fallback.mjs";

const config = {
  plugins: [
    ["@tailwindcss/postcss", {}],
    // After Tailwind: translucent colours (bg-primary/10…) for browsers without color-mix().
    colorMixFallback(),
  ],
};

export default config;
