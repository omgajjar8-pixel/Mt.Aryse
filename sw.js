// One service worker for the whole site (landing, playback, prototype), so each works with no network after one visit.
// Pages: network first (updates show up right away when online), cached copy when offline.
// Map tiles: cache first, kept in their own cache so app updates don't throw them away.
// Map library and fonts: served from cache, refreshed in the background.
// Other files: cache first.
const CACHE = "mt-aryse-v5";
const TILES = "mt-aryse-tiles-v1";
const MAX_TILES = 4000;
const FILES = ["./", "icon.svg", "playback/", "playback/manifest.webmanifest", "playback/icon.svg", "prototype/", "prototype/manifest.webmanifest", "prototype/icon-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== TILES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trimTiles() {
  const c = await caches.open(TILES), keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await c.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("./")))
    );
    return;
  }

  if (url.hostname.endsWith("tile.opentopomap.org")) {
    // Tiles are the same on every subdomain, so cache them under one key.
    const key = new Request(req.url.replace(/\/\/[abc]\.tile/, "//a.tile"));
    e.respondWith(
      caches.open(TILES).then((c) => c.match(key).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === "opaque") { c.put(key, res.clone()); if (Math.random() < 0.02) trimTiles(); }
        return res;
      })))
    );
    return;
  }

  if (url.hostname === "cdnjs.cloudflare.com" || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(
      caches.open(CACHE).then((c) => c.match(req).then((hit) => {
        const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      }))
    );
    return;
  }

  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
