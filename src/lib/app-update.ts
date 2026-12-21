/**
 * Set once a newer deploy than the one this tab runs is detected (AppUpdateWatcher).
 * The next navigation, or a pull-to-refresh, then loads the page fully so the new
 * version is used, without interrupting what is on screen now.
 */
let updatePending = false;

export function isAppUpdatePending(): boolean {
  return updatePending;
}

export function markAppUpdatePending(): void {
  updatePending = true;
}
