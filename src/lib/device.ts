/**
 * Resolves or generates a persistent device UUID for student authentication.
 * Stores in localStorage with fallback to long-lived cookies.
 */
export function getDeviceId(): string {
  if (typeof window === "undefined") return "";

  const STORAGE_KEY = "rewaa_device_id";
  try {
    let deviceId = localStorage.getItem(STORAGE_KEY);

    if (!deviceId) {
      // Check cookie fallback
      const cookieMatch = document.cookie.match(new RegExp(`(^|;\\s*)${STORAGE_KEY}=([^;]*)`));
      if (cookieMatch && cookieMatch[2]) {
        deviceId = decodeURIComponent(cookieMatch[2]);
      } else {
        deviceId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : "dev_" + Math.random().toString(36).substring(2) + Date.now().toString(36);
      }
      localStorage.setItem(STORAGE_KEY, deviceId);
      document.cookie = `${STORAGE_KEY}=${encodeURIComponent(deviceId)}; path=/; max-age=315360000; SameSite=Lax`;
    }

    return deviceId;
  } catch {
    return "";
  }
}

/** True on iPhone/iPad (incl. iPadOS reporting as Macintosh with touch). */
export function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1)
  );
}

/** True when running as an installed home-screen / standalone app. */
export function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches)
  );
}

/**
 * Extra context sent with student login/register so the backend can allow a one-time
 * device rebind for iOS home-screen apps (whose storage is separate from Safari's).
 * Returns undefined when not applicable so the field is omitted.
 */
export function getDeviceContext(): "ios_standalone" | undefined {
  return isIosDevice() && isStandaloneDisplay() ? "ios_standalone" : undefined;
}
