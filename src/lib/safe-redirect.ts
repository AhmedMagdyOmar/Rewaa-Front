/**
 * Post-auth `redirect` query param handling (open-redirect safe).
 *
 * Accepts only same-origin relative paths: must start with a single "/", and
 * may not contain backslashes, control characters, "//" or a scheme, even after
 * (repeated) percent-decoding. Returns the path WITHOUT a locale prefix
 * (the i18n router adds the current locale), or null when the value is unsafe.
 */
const LOCALE_PREFIX = /^\/(ar|en)(?=\/|\?|#|$)/;

export function sanitizeRedirectPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string" || raw.length > 2048) return null;

  // Check the raw value and every percent-decoded form (catches %2f%2f, %5c, double-encoding).
  let current = raw;
  for (let i = 0; i < 4; i++) {
    if (!isSafeShape(current)) return null;
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (decoded === current) break;
    current = decoded;
  }
  if (!isSafeShape(current)) return null;

  // Final parse check: must resolve to the same origin.
  try {
    const base = "http://redirect.invalid";
    const parsed = new URL(raw, base);
    if (parsed.origin !== base) return null;
    const path = parsed.pathname.replace(LOCALE_PREFIX, "") || "/";
    // Never bounce back into the auth pages.
    if (path.startsWith("/auth")) return null;
    return `${path}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

function isSafeShape(value: string): boolean {
  if (!value.startsWith("/")) return false;
  if (value.startsWith("//")) return false;
  if (value.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  // A scheme anywhere before the first "/" after the leading slash, e.g. "/javascript:..." is harmless,
  // but reject "scheme:" at the start of the path segment to be strict.
  if (/^\/+[a-z][a-z0-9+.-]*:/i.test(value)) return false;
  return true;
}

/** Query-string suffix carrying the redirect between login and register. */
export function redirectQuery(path: string | null): string {
  return path ? `?redirect=${encodeURIComponent(path)}` : "";
}
