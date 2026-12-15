// One-off generator for PWA icons (not part of the app bundle).
// Usage: node scripts/generate-pwa-icons.mjs
// Source: public/rewaa_logo.png. Outputs: public/icons/*, src/app/apple-icon.png
import sharp from "sharp";

const BRAND = "#007fff";
const SRC = "public/rewaa_logo.png";

const trimmed = await sharp(SRC).trim({ threshold: 10 }).toBuffer();


async function whiteLogo(size, ratio) {
  const box = Math.round(size * ratio);
  const resized = await sharp(trimmed).resize(box, box, { fit: "inside" }).ensureAlpha().toBuffer();
  const alpha = await sharp(resized).extractChannel("alpha").toBuffer();
  const { width, height } = await sharp(resized).metadata();
  return sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .joinChannel(alpha)
    .png()
    .toBuffer();
}

async function compose(size, bg, fg, out) {
  await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: fg, gravity: "center" }])
    .png()
    .toFile(out);
  console.log("wrote", out);
}

for (const size of [192, 512]) {
  // "any": blue logo on white, ~8% padding
  await compose(size, "#ffffff", await sharp(trimmed).resize(Math.round(size * 0.84), Math.round(size * 0.84), { fit: "inside" }).png().toBuffer(), `public/icons/icon-${size}.png`);
  // "maskable": white logo on brand blue, inside the 60% central safe zone (~20% padding per side)
  await compose(size, BRAND, await whiteLogo(size, 0.6), `public/icons/maskable-${size}.png`);
}
await compose(180, BRAND, await whiteLogo(180, 0.7), "src/app/apple-icon.png");
