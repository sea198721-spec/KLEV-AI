const CACHE = "klev-ai-gemini-diagnostic-v3";
const FILES = ["./", "./index.html", "./widget.html?homescreen=1", "./widget.html", "./widget.css", "./widget.js", "./styles.css", "./app.js", "./manifest.webmanifest", "./klev.svg", "./klev-open.png", "./klev-sleep.png", "./klev-bored.png", "./klev-jump.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.pathname.startsWith("/api/")) return;
  e.respondWith(caches.match(e.request).then(cached => cached || fetch(e.request).then(response => {
    if (response && response.ok) { const copy = response.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return response;
  }).catch(() => caches.match("./index.html"))));
});
