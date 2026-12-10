// Screen Wake Lock keeper: holds the lock while enabled, re-acquires it when the page becomes
// visible again and when the browser releases it while visible. Every change is reported.
import { EVT } from "./constants";

/**
 * @param {{ request: (() => Promise<any>) | null,
 *   doc: { visibilityState: string, addEventListener: Function, removeEventListener: Function },
 *   onEvent: (type: string, detail?: object) => void }} deps
 *   `request` is `() => navigator.wakeLock.request("screen")`, or null when unsupported.
 */
export function createWakeLock({ request, doc, onEvent }) {
  let wanted = false;
  /** @type {any} */
  let sentinel = null;
  /** @type {Promise<boolean> | null} */
  let pending = null;

  function onRelease() {
    sentinel = null;
    onEvent(EVT.WAKE_RELEASE, { visibility: doc.visibilityState, wanted });
    if (wanted && doc.visibilityState === "visible") acquire("release");
  }

  /**
   * Requests the lock unless already held or in flight.
   * @param {string} [why] reason, logged with the result
   * @returns {Promise<boolean>} held after the attempt
   */
  function acquire(why = "start") {
    if (!wanted || sentinel) return Promise.resolve(Boolean(sentinel));
    if (pending) return pending;
    if (!request) {
      onEvent(EVT.WAKE_REFUSED, { why, error: "unsupported" });
      return Promise.resolve(false);
    }
    pending = request()
      .then((s) => {
        if (!wanted) {
          s.release?.();
          return false;
        }
        sentinel = s;
        s.addEventListener?.("release", onRelease, { once: true });
        onEvent(EVT.WAKE_ACQUIRED, { why });
        return true;
      })
      .catch((err) => {
        onEvent(EVT.WAKE_REFUSED, { why, error: String(err?.name || err) });
        return false;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  }

  function onVisibility() {
    if (doc.visibilityState === "visible") acquire("visible");
  }

  return {
    /** Start keeping the screen awake. @returns {Promise<boolean>} */
    enable() {
      if (!wanted) doc.addEventListener("visibilitychange", onVisibility);
      wanted = true;
      return acquire("start");
    },
    /** Retry if wanted, visible and not held (called from the sampler tick). */
    retry: () => (doc.visibilityState === "visible" ? acquire("retry") : Promise.resolve(false)),
    /** Stop keeping the screen awake and release the lock. */
    async disable() {
      wanted = false;
      doc.removeEventListener("visibilitychange", onVisibility);
      const s = sentinel;
      sentinel = null;
      if (s) {
        s.removeEventListener?.("release", onRelease);
        await s.release?.().catch(() => {});
      }
    },
    /** @returns {boolean} */
    held: () => Boolean(sentinel && !sentinel.released),
  };
}
