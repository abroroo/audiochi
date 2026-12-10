/**
 * Service-worker logic for the sleep routes (02, "Offline at night"; R13, R14), kept pure and
 * import-free so scripts/build-sw.mjs can inline it into public/sleep-sw.js and Jest can test
 * it with fake caches. Precached: shell pages, the model, its metadata and space, the ORT wasm
 * and the capture worklet. Pages are network-first (fresh by day, cached at night); assets are
 * cache-first. Never skipWaiting by itself: the page asks for it when no night is running.
 */

export const CACHE_PREFIX = "audiochi-sleep-";

/** @returns {string} the cache name of a version */
export const cacheName = (version) => CACHE_PREFIX + version;

/**
 * How to answer a request.
 * @param {URL} url
 * @param {{ origin: string, scope: string, precache: string[], bypass: string[],
 *   navigate: boolean }} ctx
 * @returns {"asset"|"static"|"page"|"pass"} pass = let the browser fetch it untouched
 */
export function routeFor(url, { origin, scope, precache, bypass, navigate }) {
  if (url.origin !== origin) return "pass";
  const path = url.pathname;
  if (bypass.some((p) => path === p || path.startsWith(`${p}/`))) return "pass";
  if (navigate) return path === scope || path.startsWith(`${scope}/`) ? "page" : "pass";
  if (precache.includes(path)) return "asset";
  if (path.startsWith("/_next/static/")) return "static";
  return "pass";
}

/** @returns {string[]} our caches that belong to other versions */
export const staleCaches = (keys, version) =>
  keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== cacheName(version));

/**
 * @param {{ caches: any, fetchImpl: (req: any) => Promise<any>, version: string,
 *   precache: string[], shell: string[], scope: string, bypass: string[], origin: string }} deps
 */
export function createSwHandlers(deps) {
  const { caches, fetchImpl, version, precache, shell, scope, bypass, origin } = deps;
  const name = cacheName(version);
  const open = () => caches.open(name);

  async function cacheFirst(request) {
    const cache = await open();
    const hit = await cache.match(request);
    if (hit) return hit;
    const res = await fetchImpl(request);
    if (res && res.ok) await cache.put(request, res.clone());
    return res;
  }

  async function networkFirst(request) {
    const cache = await open();
    try {
      const res = await fetchImpl(request);
      if (res && res.ok) await cache.put(request, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  }

  return {
    install: async () => (await open()).addAll([...precache, ...shell]),
    async activate() {
      await Promise.all(staleCaches(await caches.keys(), version).map((k) => caches.delete(k)));
    },
    /** @returns {Promise<any>|null} a response promise, or null to leave the request alone */
    respond(request) {
      if (request.method !== "GET") return null;
      const navigate = request.mode === "navigate";
      const route = routeFor(new URL(request.url), { origin, scope, precache, bypass, navigate });
      if (route === "page") return networkFirst(request);
      if (route === "asset" || route === "static") return cacheFirst(request);
      return null;
    },
    /** Cache what the page already loaded before the worker controlled it (its JS chunks). */
    async cacheUrls(urls) {
      const ok = urls.filter((u) => {
        const url = new URL(u, origin);
        const navigate = url.pathname === scope || url.pathname.startsWith(`${scope}/`);
        return routeFor(url, { origin, scope, precache, bypass, navigate }) !== "pass";
      });
      const cache = await open();
      await Promise.all(ok.map(async (u) => (await cache.match(u)) || cache.add(u)));
      return ok.length;
    },
  };
}
