/* eslint-disable @next/next/no-img-element -- plain <img>: the splash must paint from the first
   HTML bytes, before any JS or the image optimizer runs. */

/** sessionStorage key: the splash plays once per app launch, not on every full reload. */
export const SPLASH_SEEN_KEY = "rewaa_splash_seen";

// Runs while the HTML is parsed, before the splash paints: a reload inside the same launch
// (auto-update, pull to refresh, login redirect) skips the splash entirely.
const skipScript = `try{if(sessionStorage.getItem("${SPLASH_SEEN_KEY}"))document.documentElement.setAttribute("data-splash-done","")}catch(e){}`;

/**
 * Launch screen of the installed app (display-mode: standalone only; CSS in globals.css).
 * Server-rendered so it shows with the very first paint, picking up where the phone's own
 * launch screen leaves off; AppSplashDismiss fades it out once the page is interactive.
 */
export function AppSplash({ locale }: { locale: string }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: skipScript }} />
      <div id="app-splash" className="app-splash" aria-hidden="true">
        <img
          src="/rewaa_logo.svg"
          alt=""
          className="app-splash__logo app-splash__logo--light"
          width={160}
          height={100}
        />
        <img
          src="/rewaa_logo_white.svg"
          alt=""
          className="app-splash__logo app-splash__logo--dark"
          width={160}
          height={100}
        />
        <span className="app-splash__bar" />
        <span className="app-splash__tagline">
          {locale === "ar" ? "منصة رواء التعليمية" : "Rewaa Educational Platform"}
        </span>
      </div>
    </>
  );
}
