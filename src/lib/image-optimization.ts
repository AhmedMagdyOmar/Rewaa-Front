/**
 * Origins whose images Next.js may resize and compress: the `images.remotePatterns` of
 * next.config.ts (our API server and its storage), as "protocol//host" entries.
 */
const OPTIMIZABLE_ORIGINS = (process.env.IMAGE_OPTIMIZATION_ORIGINS ?? "")
  .split(",")
  .filter(Boolean);

/**
 * Whether next/image may optimize this source. Teachers can paste a cover link from any site, and
 * the optimizer refuses hosts it doesn't know (the image would break), so those, like local
 * previews (blob:, data:), are shown as they are: pass `unoptimized={!canOptimizeImage(src)}`.
 */
export function canOptimizeImage(src?: string | null): boolean {
  if (!src) return false;
  // Files from public/ (a query string would need images.localPatterns).
  if (src.startsWith("/") && !src.startsWith("//")) return !src.includes("?");
  try {
    const { protocol, host } = new URL(src);
    return OPTIMIZABLE_ORIGINS.includes(`${protocol}//${host}`);
  } catch {
    return false;
  }
}
