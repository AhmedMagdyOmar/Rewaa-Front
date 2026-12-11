import * as React from "react";

function newKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/**
 * One idempotency key per logical attempt. `get(fingerprint)` returns the same key for as long
 * as the fingerprint (the data being submitted) is unchanged, so a retry after a timeout or
 * error re-sends the same key and the server can de-duplicate it. Call `reset()` on success,
 * or change the fingerprint (the user edited the form) to start a new attempt.
 */
export function useIdempotencyKey() {
  const ref = React.useRef<{ fingerprint: string; key: string } | null>(null);
  return React.useMemo(
    () => ({
      get(fingerprint: string): string {
        if (!ref.current || ref.current.fingerprint !== fingerprint) {
          ref.current = { fingerprint, key: newKey() };
        }
        return ref.current.key;
      },
      reset() {
        ref.current = null;
      },
    }),
    [],
  );
}
