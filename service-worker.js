/**
 * Keeps a copy of the game, so it opens without a connection. The page itself is
 * always loaded from the network first, so a new version shows up right away.
 */
const CACHE_PREFIX = "secret-hitler-online-";
const CACHE = CACHE_PREFIX + "v1";

async function precache() {
  const cache = await caches.open(CACHE);
  const response = await fetch("asset-manifest.json", { cache: "no-cache" });
  const { files } = await response.json();
  const urls = Object.values(files).filter((url) => !url.endsWith(".map"));
  const known = await cache.keys();
  const wanted = urls
    .concat("./", "manifest.json", "favicon.ico", "logo192.png", "logo512.png")
    .map((url) => new URL(url, self.registration.scope).href);

  // Files in static/ have a hash in their name, so they never change.
  const cached = new Set(known.map((request) => request.url));
  await cache.addAll(
    wanted.filter((url) => !url.includes("/static/") || !cached.has(url))
  );
  await Promise.all(
    known
      .filter((request) => !wanted.includes(request.url))
      .map((request) => cache.delete(request))
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function fromNetworkFirst(request, cacheKey) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(6000) });
    if (response.ok) {
      await cache.put(cacheKey, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return cached;
    }
    throw error;
  }
}

async function fromCacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }
  if (request.mode === "navigate") {
    // Lobby links differ in their parameters, but it is always the same page.
    event.respondWith(fromNetworkFirst(request, self.registration.scope));
  } else if (url.pathname.includes("/static/")) {
    event.respondWith(fromCacheFirst(request));
  } else {
    event.respondWith(fromNetworkFirst(request, request));
  }
});
