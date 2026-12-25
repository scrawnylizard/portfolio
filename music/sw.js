// Offline support for the /music songbook. Built by Eleventy from music/sw.njk.
//
// On install it saves the song list, every song page and the shared styles,
// scripts and fonts, so charts open with no signal. Pages are fetched fresh
// whenever there is a connection (and the saved copy updated); the saved copy
// is only used when the network fails. Each site build gives this file a new
// version, so the next online visit saves any new or changed songs.

const VERSION = "my37uacf";
const CACHE = `songbook-${VERSION}`;

const PRECACHE = [
  "/music/",
  "/music/i-love-you-and-buddha-too/",
  "/music/manifest.webmanifest",
  "/assets/css/main.css",
  "/assets/js/app.js",
  "/assets/fonts/montserrat-normal-latin.woff2",
  "/assets/fonts/permanent-marker-normal-latin.woff2",
  "/assets/img/texture-grain.svg",
  "/assets/img/texture-mottle.svg",
  "/assets/img/music-favicon-32.png",
  "/assets/img/music-icon-180.png",
  "/assets/img/music-icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // save each file on its own so one missing file can't stop the rest
        Promise.allSettled(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" }))))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith("songbook-") && key !== CACHE).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate" || request.destination === "document") {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});

// pages: try the network, keep a copy, fall back to the saved copy offline
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const saved =
      (await cache.match(request, { ignoreSearch: true })) ||
      (await cache.match(withSlash(request.url), { ignoreSearch: true }));
    return saved || offlinePage();
  }
}

// styles, scripts, fonts, images: answer from the saved copy at once,
// refreshing it in the background when online
async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);
  if (saved) {
    event.waitUntil(refresh);
    return saved;
  }
  return (await refresh) || Response.error();
}

function withSlash(href) {
  const url = new URL(href);
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.href;
}

async function offlinePage() {
  const cache = await caches.open(CACHE);
  return (
    (await cache.match("/music/")) ||
    new Response("You're offline and this page hasn't been saved yet.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  );
}
