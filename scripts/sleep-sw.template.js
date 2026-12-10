/* Service worker for the sleep logger (/sleep routes only). Logic: src/sleep/sw/swCore.js. */
/*__SW_CORE__*/

const SW = /*__SW_CONFIG__*/;

const handlers = createSwHandlers({
  caches: self.caches,
  fetchImpl: (request) => fetch(request),
  origin: self.location.origin,
  ...SW,
});

// No skipWaiting here: an update waits until the page says no night is running (R14).
self.addEventListener("install", (event) => event.waitUntil(handlers.install()));
self.addEventListener("activate", (event) =>
  event.waitUntil(handlers.activate().then(() => self.clients.claim())),
);
self.addEventListener("fetch", (event) => {
  const response = handlers.respond(event.request);
  if (response) event.respondWith(response);
});
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SKIP_WAITING") self.skipWaiting();
  if (data.type === "CACHE_URLS" && Array.isArray(data.urls)) {
    event.waitUntil(handlers.cacheUrls(data.urls));
  }
});
