/* Rewaa service worker (hand-written).
 * Caches only immutable/static, non-user-specific assets. It NEVER caches HTML/RSC
 * (authenticated, per-user) and never touches cross-origin requests (the API). */
const VERSION = "v1";
const STATIC_CACHE = `rewaa-static-${VERSION}`;
const ASSET_CACHE = `rewaa-assets-${VERSION}`;
const PRECACHE = [
  "/offline.html",
  "/rewaa_logo.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-192.png",
  "/icons/maskable-512.png",
];
const ASSET_RE = /\.(?:png|jpe?g|svg|webp|avif|gif|ico|woff2?|ttf|otf)$/i;

self.addEventListener("install", (event) => {
  // Safe to skip waiting: cached JS/CSS are content-hashed (/_next/static), and HTML is never cached.
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => c.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("rewaa-") && k !== STATIC_CACHE && k !== ASSET_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// Hashed build files pile up across deploys; keep only the most recent entries.
const MAX_STATIC_ENTRIES = 300;

async function trimCache(cache, max) {
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((k) => cache.delete(k)));
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.status === 200) {
    cache.put(request, res.clone()).then(() => trimCache(cache, MAX_STATIC_ENTRIES));
  }
  return res;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  // Also look in the precache: the offline page logo/icons live there, and must load offline.
  const hit = (await cache.match(request)) || (await caches.match(request));
  const network = fetch(request)
    .then((res) => {
      if (res.ok && res.status === 200) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never intercept the API / other origins
  if (request.headers.has("range")) return;

  const path = url.pathname;
  if (
    path === "/sw.js" ||
    path.startsWith("/downloads/") ||
    path.startsWith("/.well-known/") ||
    path.startsWith("/_next/image") ||
    path.startsWith("/api/")
  ) {
    return;
  }

  // Page navigations: network only, offline page as the fallback. Never cached.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match("/offline.html");
        return cached || new Response("Offline", { status: 503 });
      }),
    );
    return;
  }

  if (path.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // Static files from /public (images, fonts, icons). Skip RSC/data requests.
  if (ASSET_RE.test(path) && !url.search.includes("_rsc")) {
    event.respondWith(staleWhileRevalidate(request, ASSET_CACHE));
  }
});

// ---------------------------------------------------------------------------
// Push notifications (Firebase Cloud Messaging, data-only web messages).
// The backend sends: notification_id, title, body, screen, params (JSON), role,
// locale, tag. The worker shows the notification itself and, on click, opens
// /{locale}/notifications/open which maps `screen` to the right page.
// ---------------------------------------------------------------------------

function parsePushPayload(event) {
  if (!event.data) return {};
  try {
    const payload = event.data.json();
    return { ...(payload.notification || {}), ...(payload.data || {}) };
  } catch {
    return { body: event.data.text() };
  }
}

self.addEventListener("push", (event) => {
  const data = parsePushPayload(event);
  const locale = data.locale === "en" ? "en" : "ar";
  const title = data.title || (locale === "en" ? "Rewaa" : "رواء");

  const openParams = new URLSearchParams();
  for (const key of ["notification_id", "role", "screen", "params"]) {
    if (data[key]) openParams.set(key, data[key]);
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icons/icon-192.png",
        // Android status-bar icon: must be a white silhouette on transparency,
        // otherwise the system draws a plain grey square.
        badge: "/icons/badge-96.png",
        // Sound/heads-up are decided by the phone's channel settings; asking for
        // vibration and never marking the notification silent lets it alert as
        // loudly as those settings allow.
        silent: false,
        vibrate: [200, 100, 200],
        timestamp: Date.now(),
        dir: locale === "ar" ? "rtl" : "ltr",
        lang: locale,
        tag: data.tag || undefined,
        renotify: Boolean(data.tag),
        data: { url: `/${locale}/notifications/open?${openParams.toString()}` },
      }),
      // Let open tabs refresh their in-app notifications list right away.
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clients) => clients.forEach((client) => client.postMessage({ type: "rewaa:push" }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clients) => {
      const client = clients.find((c) => new URL(c.url).origin === self.location.origin);
      if (client) {
        await client.focus();
        if ("navigate" in client) {
          const navigated = await client.navigate(target.href).catch(() => null);
          if (navigated) return;
        }
      }
      await self.clients.openWindow(target.href);
    }),
  );
});
