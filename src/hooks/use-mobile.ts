import * as React from "react";

// Below this width (phones + portrait tablets) the dashboard switches to the
// mobile-app layout: off-canvas sidebar sheet + bottom tab bar.
const MOBILE_BREAKPOINT = 1024;
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

const getSnapshot = () => window.matchMedia(QUERY).matches;
// The server (and the hydration pass) always renders the desktop tree so the
// markup matches; React re-renders with the real value right after hydration.
const getServerSnapshot = () => false;

export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
