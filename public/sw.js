const VERSION = "monarca-pwa-v2";
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const CARDS = `${VERSION}-cards`;
const DATA = `${VERSION}-data`;

const PRECACHE = [
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isGet(request) {
  return request.method === "GET";
}

function sameOrigin(url) {
  return url.origin === self.location.origin;
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      cache.put(request, fresh.clone());
    }
    return fresh;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error("offline");
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh.ok) cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (!isGet(request)) return;

  const url = new URL(request.url);
  if (!sameOrigin(url)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(SHELL);
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            cache.put(request, fresh.clone());
            cache.put("/", fresh.clone());
          }
          return fresh;
        } catch {
          return (
            (await cache.match(request)) ||
            (await cache.match("/")) ||
            (await cache.match("/offline.html"))
          );
        }
      })(),
    );
    return;
  }

  if (url.pathname.startsWith("/cards/")) {
    event.respondWith(cacheFirst(request, CARDS));
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  if (
    url.pathname === "/api/workbench" ||
    url.pathname.startsWith("/api/docs/") ||
    url.pathname === "/api/cards" ||
    url.pathname === "/api/ai"
  ) {
    event.respondWith(networkFirst(request, DATA));
  }
});
