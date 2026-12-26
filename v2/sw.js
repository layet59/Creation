const CACHE_NAME = "creation-v2-shell-v2";
const SCOPE_URL = new URL(self.registration.scope);
const APP_SHELL = [
  new URL("index.html", SCOPE_URL).href,
  new URL("manifest.webmanifest", SCOPE_URL).href,
  new URL("icon.svg", SCOPE_URL).href
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith("creation-v2-shell-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      !url.pathname.startsWith(SCOPE_URL.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    if (request.mode === "navigate") {
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(new URL("index.html", SCOPE_URL).href, response.clone());
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request, { ignoreSearch: true }) ||
          await cache.match(new URL("index.html", SCOPE_URL).href);
        if (cached) return cached;
        throw error;
      }
    }

    const cached = await caches.match(request, { ignoreSearch: request.mode === "navigate" });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === "navigate") {
        const app = await caches.match(new URL("index.html", SCOPE_URL).href);
        if (app) return app;
      }
      throw error;
    }
  })());
});
