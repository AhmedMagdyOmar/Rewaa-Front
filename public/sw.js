/*
 * Rewaa service worker.
 *
 * Purpose: make the site installable as an app and show a friendly screen when a
 * page is opened with no connection. It deliberately caches nothing else — every
 * request still goes straight to the network, so online behaviour is unchanged.
 */

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<meta name="theme-color" content="#ffffff" />
<title>Rewaa</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; min-height: 100dvh;
    display: flex; align-items: center; justify-content: center;
    padding: 24px; background: #f8f9ff; color: #0a0a0a; text-align: center;
    font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif;
  }
  .card { max-width: 360px; }
  .icon {
    width: 72px; height: 72px; margin: 0 auto 20px; border-radius: 20px;
    display: flex; align-items: center; justify-content: center;
    background: rgba(0, 127, 255, 0.1); color: #007fff;
  }
  h1 { font-size: 20px; margin: 0 0 8px; }
  p { margin: 0 0 4px; color: #6b7280; font-size: 14px; line-height: 1.6; }
  button {
    margin-top: 20px; border: 0; border-radius: 999px; padding: 12px 28px;
    background: #007fff; color: #fff; font: inherit; font-weight: 600; cursor: pointer;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="icon" aria-hidden="true">
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M5 12.86a10 10 0 0 1 5.17-2.69"/><path d="M19 12.86a10 10 0 0 0-2-1.39"/><path d="M2 8.82a15 15 0 0 1 4.18-2.65"/><path d="M22 8.82a15 15 0 0 0-11.29-3.76"/><path d="m2 2 20 20"/></svg>
    </div>
    <h1>لا يوجد اتصال بالإنترنت</h1>
    <p>تأكد من اتصالك ثم حاول مرة أخرى.</p>
    <p dir="ltr">You're offline. Check your connection and try again.</p>
    <button type="button" onclick="location.reload()">إعادة المحاولة · Retry</button>
  </div>
</body>
</html>`;

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Only page navigations get the offline fallback; everything else is untouched.
  if (request.method !== "GET" || request.mode !== "navigate") return;

  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(OFFLINE_HTML, {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ),
  );
});
