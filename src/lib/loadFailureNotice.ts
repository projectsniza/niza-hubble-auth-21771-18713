/** Fired by the database client when a read has failed for good, after its automatic retries. */
export const LOAD_FAILED_EVENT = 'niza:load-failed';

export const announceLoadFailure = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(LOAD_FAILED_EVENT));
};

const QUIET_MS = 30_000;

/**
 * Many screens show an empty list when their data did not arrive. This says so on every screen,
 * once per 30 seconds at most, so an empty list is not mistaken for "nothing there".
 */
export function listenForLoadFailures(show: (message: string) => void): () => void {
  let last = -Infinity;
  const onFailed = () => {
    const now = Date.now();
    if (now - last < QUIET_MS) return;
    last = now;
    show(navigator.onLine === false
      ? 'You are offline, so some information is missing from this page. Reconnect and refresh.'
      : 'Some information could not be loaded, so lists on this page may look empty or incomplete. Refresh to try again.');
  };
  window.addEventListener(LOAD_FAILED_EVENT, onFailed);
  return () => window.removeEventListener(LOAD_FAILED_EVENT, onFailed);
}
