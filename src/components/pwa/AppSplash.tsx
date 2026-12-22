import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import { REWAA_LOGO_PATHS as P, REWAA_LOGO_VIEWBOX } from "./rewaa-logo-paths";

/** sessionStorage key: the splash plays once per app launch, not on every full reload. */
export const SPLASH_SEEN_KEY = "rewaa_splash_seen";

/**
 * Runs while the HTML is parsed, before the splash paints:
 * - a reload inside the same launch (auto-update, pull to refresh, login redirect) skips the
 *   splash entirely (data-splash-done);
 * - otherwise, in the installed app, the status bar goes dark with the splash
 *   (data-splash-active; AppSplashDismiss restores the theme's colour as it leaves);
 * - the writing starts (data-splash-play, holding the start time) once the page has loaded,
 *   because Chrome keeps its own launch screen over the app until then, or after 900 ms if the
 *   load drags on, so the word is never written unseen nor left waiting on a blank screen.
 */
const bootScript = `(function(){var h=document.documentElement;try{if(sessionStorage.getItem("${SPLASH_SEEN_KEY}")){h.setAttribute("data-splash-done","");return}}catch(e){}if(!matchMedia("(display-mode: standalone)").matches)return;h.setAttribute("data-splash-active","");document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content","${THEME_BAR_COLORS.dark}")});var play=function(){if(!h.hasAttribute("data-splash-play"))h.setAttribute("data-splash-play",String(Math.round(performance.now())))};if(document.readyState==="complete")play();else{addEventListener("load",play,{once:true});setTimeout(play,900)}})()`;

/**
 * Launch screen of the installed app (display-mode: standalone only; CSS in globals.css).
 * Server-rendered so it shows with the very first paint, on the same dark navy as Chrome's own
 * launch screen (manifest background_color), so the hand-over between them is invisible.
 * «رواء» is then written right to left, letter by letter, as a hand writes it, and a shine
 * crosses the word. AppSplashDismiss fades it out once the writing is done and the page is ready.
 */
export function AppSplash({ locale }: { locale: string }) {
  return (
    <>
      {/* Before the splash markup: a reload in the same launch must skip it before it paints. */}
      <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      <div id="app-splash" className="app-splash" aria-hidden="true">
        <svg className="app-splash__logo" viewBox={REWAA_LOGO_VIEWBOX} focusable="false">
          <defs>
            <clipPath id="app-splash-word">
              {Object.values(P).map((d) => (
                <path key={d} d={d} />
              ))}
            </clipPath>
            <linearGradient id="app-splash-shine" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#9cc6ff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#9cc6ff" stopOpacity="0.95" />
              <stop offset="1" stopColor="#9cc6ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path className="app-splash__stroke app-splash__stroke--ra" d={P.RA} />
          <path className="app-splash__stroke app-splash__stroke--waw" d={P.WAW} />
          <path className="app-splash__stroke app-splash__stroke--alif" d={P.ALIF} />
          <path className="app-splash__stroke app-splash__stroke--ain" d={P.AIN} />
          <path className="app-splash__stroke app-splash__stroke--page" d={P.PAGE_LEFT} />
          <path
            className="app-splash__stroke app-splash__stroke--page app-splash__stroke--accent"
            d={P.PAGE_MIDDLE}
          />
          <g clipPath="url(#app-splash-word)">
            <g transform="skewX(-18)">
              <rect
                className="app-splash__shine"
                x="900"
                y="0"
                width="200"
                height="700"
                fill="url(#app-splash-shine)"
              />
            </g>
          </g>
        </svg>
        <span className="app-splash__line" />
        <span className="app-splash__tagline">
          {locale === "ar" ? "منصة رواء التعليمية" : "Rewaa Educational Platform"}
        </span>
        <span className="app-splash__bar" />
      </div>
    </>
  );
}
