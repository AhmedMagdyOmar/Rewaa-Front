import * as React from "react";

/**
 * Tiny shared store letting a screen (e.g. an in-progress exam attempt) hide the floating
 * support WhatsApp button while it is mounted. Reference-counted so nested/overlapping
 * callers are safe.
 */
let hiders = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHideSupportWhatsApp(enabled = true) {
  React.useEffect(() => {
    if (!enabled) return;
    hiders += 1;
    emit();
    return () => {
      hiders -= 1;
      emit();
    };
  }, [enabled]);
}

export function useIsSupportWhatsAppHidden() {
  return React.useSyncExternalStore(
    subscribe,
    () => hiders > 0,
    () => false,
  );
}
