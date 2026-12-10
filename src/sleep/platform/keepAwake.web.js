/**
 * Screen Wake Lock. The browser drops the lock when the page is hidden; that is reported via
 * onLost so the supervisor re-acquires on the next "visible" and on a timer.
 */

/**
 * @param {{ nav: any }} deps
 * @returns {{ acquire(): Promise<boolean>, release(): Promise<void>, held(): boolean,
 *   onLost(fn: () => void): () => void }}
 */
export function createWebKeepAwake({ nav }) {
  const lostFns = new Set();
  let sentinel = null;
  let releasing = false;

  return {
    async acquire() {
      if (sentinel && !sentinel.released) return true;
      if (!nav.wakeLock) return false;
      try {
        const s = await nav.wakeLock.request("screen");
        sentinel = s;
        s.addEventListener("release", () => {
          if (sentinel === s) sentinel = null;
          if (!releasing) lostFns.forEach((fn) => fn());
        });
        return true;
      } catch {
        return false; // refused: low power mode, hidden page, or no user activation
      }
    },
    async release() {
      releasing = true;
      try {
        await sentinel?.release();
      } finally {
        sentinel = null;
        releasing = false;
      }
    },
    held: () => !!sentinel && !sentinel.released,
    onLost(fn) {
      lostFns.add(fn);
      return () => lostFns.delete(fn);
    },
  };
}
