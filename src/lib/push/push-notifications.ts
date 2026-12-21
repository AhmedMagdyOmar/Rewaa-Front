import { devicesService } from "@/lib/api/devices-service";
import type { NotificationsRole } from "@/lib/api/notifications-service";
import { getDeviceId, isIosDevice, isStandaloneDisplay } from "@/lib/device";

/**
 * Web push through Firebase Cloud Messaging.
 * The token is created against the site's own service worker (/sw.js), which renders
 * incoming pushes itself, so no firebase-messaging-sw.js is needed.
 */

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

const REGISTRATION_STORAGE_KEY = "rewaa_push_registration";

export const isPushConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.messagingSenderId &&
  firebaseConfig.appId &&
  vapidKey,
);

export type PushAvailability =
  | "unavailable" // not configured, unsupported browser, or no service worker (dev)
  | "needs-install" // iPhone/iPad in Safari: push only works from the home-screen app
  | "default"
  | "granted"
  | "denied";

/** Re-register at least daily so a token the backend dropped gets linked again. */
const RESYNC_AFTER_MS = 24 * 60 * 60 * 1000;

interface StoredRegistration {
  role: NotificationsRole;
  userId: string;
  token: string;
  locale: string;
  syncedAt: number;
}

async function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  // The worker is registered in production builds only (ServiceWorkerRegister).
  const registration = await navigator.serviceWorker.getRegistration("/");
  if (!registration) return null;
  return navigator.serviceWorker.ready;
}

export async function getPushAvailability(): Promise<PushAvailability> {
  if (!isPushConfigured || typeof window === "undefined") return "unavailable";
  if (isIosDevice() && !isStandaloneDisplay()) return "needs-install";
  if (!("Notification" in window) || !("PushManager" in window)) return "unavailable";

  const { isSupported } = await import("firebase/messaging");
  const supported = await isSupported().catch(() => false);
  if (!supported || !(await serviceWorkerRegistration())) return "unavailable";

  const permission = Notification.permission;
  return permission === "granted" ? "granted" : permission === "denied" ? "denied" : "default";
}

async function getPushToken(): Promise<string | null> {
  const registration = await serviceWorkerRegistration();
  if (!registration) throw new Error("no-service-worker");

  const [{ getApps, initializeApp }, { getMessaging, getToken }] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
  ]);
  const app = getApps()[0] ?? initializeApp(firebaseConfig);

  const token = await getToken(getMessaging(app), {
    vapidKey,
    serviceWorkerRegistration: registration,
  });
  return token || null;
}

function readStoredRegistration(): StoredRegistration | null {
  try {
    const raw = localStorage.getItem(REGISTRATION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredRegistration) : null;
  } catch {
    return null;
  }
}

/**
 * Outcome of linking this browser to the account. `reason` names the step that failed and
 * the browser/Firebase/server error, so a failure on a real phone can be told apart
 * (it is shown under the "could not enable" toast and logged to the console).
 */
export type PushSyncResult = { ok: true } | { ok: false; reason: string };

function errorLabel(error: unknown): string {
  if (error && typeof error === "object") {
    const e = error as {
      code?: unknown;
      name?: unknown;
      message?: unknown;
      response?: { status?: unknown };
    };
    if (typeof e.response?.status === "number") return `HTTP ${e.response.status}`;
    if (typeof e.code === "string" && e.code) return e.code;
    if (typeof e.name === "string" && e.name && e.name !== "Error") return e.name;
    if (typeof e.message === "string" && e.message) return e.message.slice(0, 80);
  }
  return String(error).slice(0, 80);
}

let syncInFlight: Promise<PushSyncResult> | null = null;

/**
 * Links this browser's push token to the signed-in account. Only calls the API when the
 * token, account or language changed (or a day passed) since the last registration.
 * Requires notification permission to be granted already.
 */
export function syncPushRegistration(
  role: NotificationsRole,
  userId: string | number,
  locale: "ar" | "en",
): Promise<PushSyncResult> {
  const fail = (reason: string, error?: unknown): PushSyncResult => {
    console.warn(`[push] ${reason}`, error ?? "");
    return { ok: false, reason };
  };

  syncInFlight ??= (async (): Promise<PushSyncResult> => {
    try {
      if (!isPushConfigured) return fail("not-configured");
      if (Notification.permission !== "granted")
        return fail(`permission-${Notification.permission}`);

      let token: string | null;
      try {
        token = await getPushToken();
      } catch (error) {
        return fail(`token: ${errorLabel(error)}`, error);
      }
      if (!token) return fail("token: empty");

      const stored = readStoredRegistration();
      if (
        stored?.role === role &&
        stored.userId === String(userId) &&
        stored.token === token &&
        stored.locale === locale &&
        Date.now() - stored.syncedAt < RESYNC_AFTER_MS
      ) {
        return { ok: true };
      }

      try {
        await devicesService.register(role, {
          device_id: getDeviceId(),
          type: "web",
          fcm_token: token,
          locale,
        });
      } catch (error) {
        return fail(`server: ${errorLabel(error)}`, error);
      }
      localStorage.setItem(
        REGISTRATION_STORAGE_KEY,
        JSON.stringify({
          role,
          userId: String(userId),
          token,
          locale,
          syncedAt: Date.now(),
        } satisfies StoredRegistration),
      );
      return { ok: true };
    } catch (error) {
      return fail(`unexpected: ${errorLabel(error)}`, error);
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

export type EnablePushResult =
  | { status: "granted" | "denied" | "default" }
  | { status: "failed"; reason: string };

/** Asks for permission (must run from a user tap), then registers the token. */
export async function enablePushNotifications(
  role: NotificationsRole,
  userId: string | number,
  locale: "ar" | "en",
): Promise<EnablePushResult> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { status: permission };
  const result = await syncPushRegistration(role, userId, locale);
  return result.ok ? { status: "granted" } : { status: "failed", reason: result.reason };
}

/**
 * Called on logout while the session token is still valid, so the next person who signs in
 * on this browser does not receive the previous account's notifications. Never throws.
 */
export async function unlinkPushRegistration(role: NotificationsRole): Promise<void> {
  if (typeof window === "undefined") return;
  const stored = readStoredRegistration();
  try {
    localStorage.removeItem(REGISTRATION_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (!stored || stored.role !== role) return;
  await devicesService.remove(role, stored.token).catch(() => undefined);
}
