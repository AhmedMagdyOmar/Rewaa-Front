/**
 * Google Drive share links (file/d/<id>/…, open?id=<id>, uc?id=<id>) as Drive's embeddable
 * preview player. A Drive link is a web page, not a video file, so it can only be shown this way.
 */
export function getDrivePreviewUrl(url?: string | null): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (!/(^|\.)drive\.google\.com$/.test(parsed.hostname)) return null;
  const id =
    parsed.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] ?? parsed.searchParams.get("id") ?? null;
  return id ? `https://drive.google.com/file/d/${id}/preview` : null;
}

/**
 * Converts standard video URLs (YouTube, Vimeo, etc.) to their embeddable iframe source URLs.
 *
 * @param url Raw video URL string (or null/undefined)
 * @returns Embed URL string or null if unparseable/missing
 */
export function getEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.includes("youtube.com/embed/")) return trimmed;
  if (trimmed.includes("youtube.com/watch")) {
    const videoId = trimmed.split("v=")[1]?.split("&")[0];
    return videoId
      ? `https://www.youtube.com/embed/${videoId}`
      : trimmed.replace("watch?v=", "embed/");
  }
  if (trimmed.includes("youtu.be/")) {
    const videoId = trimmed.split("youtu.be/")[1]?.split("?")[0];
    return videoId ? `https://www.youtube.com/embed/${videoId}` : trimmed;
  }
  if (trimmed.includes("vimeo.com/")) {
    const videoId = trimmed.split("vimeo.com/")[1]?.split("?")[0];
    return videoId ? `https://player.vimeo.com/video/${videoId}` : trimmed;
  }
  return null;
}
