/**
 * Tracks the offset between the server clock and the client clock so countdowns that depend on
 * server deadlines (e.g. exam expires_at) are not skewed by a wrong device clock.
 * The offset is fed from the HTTP `Date` header (when readable) or an explicit server time.
 */
let serverOffsetMs = 0;

/** Record the server time from an HTTP Date header / ISO string. Ignores unparsable values. */
export function setServerTimeFromHeader(value: string | null | undefined): void {
  if (!value) return;
  const serverMs = new Date(value).getTime();
  if (Number.isNaN(serverMs)) return;
  serverOffsetMs = serverMs - Date.now();
}

/** serverNow - clientNow, in ms (0 until a server time has been observed). */
export function getServerOffsetMs(): number {
  return serverOffsetMs;
}
