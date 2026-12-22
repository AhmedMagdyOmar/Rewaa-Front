import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import { REWAA_LOGO_PATHS as P, REWAA_LOGO_VIEWBOX } from "./rewaa-logo-paths";

/** sessionStorage key: the splash plays once per app launch, not on every full reload. */
export const SPLASH_SEEN_KEY = "rewaa_splash_seen";

/**
 * If the page has not loaded by then, the writing starts anyway, so a very slow connection is
 * not left on the still icon. Kept well past a normal load: started earlier, the writing would
 * play under Chrome's own launch screen, which stays up until the page has loaded.
 */
const PLAY_FALLBACK_MS = 3000;

/**
 * Runs while the HTML is parsed, before the splash paints:
 * - a reload inside the same launch (auto-update, pull to refresh, login redirect) skips the
 *   splash entirely (data-splash-done);
 * - otherwise, in the installed app, the status bar goes dark with the splash
 *   (data-splash-active; AppSplashDismiss restores the theme's colour as it leaves);
 * - the writing starts (data-splash-play, holding the start time) once the page has loaded.
 */
const bootScript = `(function(){var h=document.documentElement;try{if(sessionStorage.getItem("${SPLASH_SEEN_KEY}")){h.setAttribute("data-splash-done","");return}}catch(e){}if(!matchMedia("(display-mode: standalone)").matches)return;h.setAttribute("data-splash-active","");document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.setAttribute("content","${THEME_BAR_COLORS.dark}")});var play=function(){if(!h.hasAttribute("data-splash-play"))h.setAttribute("data-splash-play",String(Math.round(performance.now())))};if(document.readyState==="complete")play();else{addEventListener("load",play,{once:true});setTimeout(play,${PLAY_FALLBACK_MS})}})()`;

const PARTS = [
  ["ra", P.RA],
  ["waw", P.WAW],
  ["alif", P.ALIF],
  ["ain", P.AIN],
  ["page-left", P.PAGE_LEFT],
  ["page-middle", P.PAGE_MIDDLE],
] as const;
const partId = (name: string) => `app-splash-${name}`;

/**
 * Launch screen of the installed app (display-mode: standalone only; CSS in globals.css).
 * Server-rendered so it shows with the very first paint, on the same dark navy as Chrome's own
 * launch screen (manifest background_color). It opens on the very icon Chrome shows there, so
 * the two read as one: once the page has loaded the icon steps back and «رواء» is written right
 * to left, letter by letter, as a hand writes it, then a shine crosses the word.
 * AppSplashDismiss fades it out once the writing is done.
 */
export function AppSplash({ locale }: { locale: string }) {
  return (
    <>
      {/* Before the splash markup: a reload in the same launch must skip it before it paints. */}
      <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      <div id="app-splash" className="app-splash" aria-hidden="true">
        {/* The logo's letters, drawn once and reused by the icon, the word and its clip. */}
        <svg className="app-splash__defs" width="0" height="0" focusable="false">
          <defs>
            {PARTS.map(([name, d]) => (
              <path key={name} id={partId(name)} d={d} />
            ))}
            <clipPath id="app-splash-word">
              {PARTS.map(([name]) => (
                <use key={name} href={`#${partId(name)}`} />
              ))}
            </clipPath>
            <linearGradient id="app-splash-shine" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#9cc6ff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#9cc6ff" stopOpacity="0.95" />
              <stop offset="1" stopColor="#9cc6ff" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>

        {/* Chrome's launch-screen icon (manifest "any" icon), until the writing starts. */}
        <span className="app-splash__tile">
          <svg viewBox={REWAA_LOGO_VIEWBOX} focusable="false">
            {PARTS.map(([name]) => (
              <use key={name} href={`#${partId(name)}`} />
            ))}
          </svg>
        </span>
        {/* The app's name, where Chrome's launch screen prints it (manifest name). */}
        <span className="app-splash__name">رواء</span>

        <svg className="app-splash__logo" viewBox={REWAA_LOGO_VIEWBOX} focusable="false">
          {PARTS.map(([name]) => (
            <use
              key={name}
              href={`#${partId(name)}`}
              className={`app-splash__stroke app-splash__stroke--${name}`}
            />
          ))}
          <g clipPath="url(#app-splash-word)">
            <g transform="skewX(-18)">
              <rect
                className="app-splash__shine"
                x="1100"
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
