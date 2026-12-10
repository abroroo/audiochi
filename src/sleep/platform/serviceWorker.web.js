/**
 * Registers the sleep service worker (scope /sleep only) and gates its updates (R14): a new
 * worker waits while a night is running and is told to take over (SKIP_WAITING) only when the
 * page is idle. After registering, it hands the worker the URLs this page already loaded, so
 * the app's JS chunks are cached for an offline reload at night.
 */

/**
 * @param {{ container: any, url: string, scope: string, isBusy: () => boolean,
 *   resourceUrls?: () => string[], onUpdated?: () => void, log?: any }} deps
 *   container = navigator.serviceWorker (null when unsupported)
 */
export function createSwUpdater({ container, url, scope, isBusy, resourceUrls, onUpdated, log }) {
  let reg = null;
  let waiting = null;

  function applyIfIdle() {
    if (!waiting || isBusy()) return false;
    waiting.postMessage({ type: "SKIP_WAITING" });
    log?.info("sw", "update applied");
    waiting = null;
    return true;
  }

  function track(worker) {
    worker?.addEventListener("statechange", () => {
      if (worker.state === "installed" && container.controller) {
        waiting = worker;
        log?.info("sw", "update waiting");
        applyIfIdle();
      }
    });
  }

  return {
    /** @returns {Promise<boolean>} registered */
    async register() {
      if (!container) return false;
      try {
        reg = await container.register(url, { scope, updateViaCache: "none" });
      } catch (err) {
        log?.warn("sw", `register failed: ${err?.message}`);
        return false;
      }
      if (reg.waiting && container.controller) waiting = reg.waiting;
      reg.addEventListener("updatefound", () => track(reg.installing));
      container.addEventListener("controllerchange", () => onUpdated?.());
      const ready = await container.ready;
      ready.active?.postMessage({ type: "CACHE_URLS", urls: resourceUrls?.() || [] });
      applyIfIdle();
      return true;
    },
    /** Call when a night ends (or the page goes idle). */
    applyIfIdle,
    /** Look for a new worker, but never during a night. */
    async checkForUpdate() {
      if (reg && !isBusy()) await reg.update().catch((e) => log?.warn("sw", e?.message));
    },
    pending: () => waiting !== null,
  };
}
