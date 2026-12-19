const CACHE = "roam-v3";
const shell = [
  "/",
  "/icon.svg",
  "/style.css",
  "/app.js",
  "/bay.svg",
  "/manifest.webmanifest",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(shell))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("roam-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.origin === location.origin &&
    shell.includes(u.pathname)
  ) {
    const cache = caches.open(CACHE);
    const cached = cache.then((c) => c.match(e.request)).catch(() => undefined);
    const network = fetch(e.request);
    // Register the write synchronously so the worker lives past a cache hit.
    e.waitUntil(
      network.then((r) => {
        if (!r.ok || r.redirected || r.status === 206) return;
        const copy = r.clone();
        return cache.then((c) => c.put(e.request, copy));
      }).catch(() => {}),
    );
    e.respondWith(cached.then((hit) => hit || network));
  }
});
