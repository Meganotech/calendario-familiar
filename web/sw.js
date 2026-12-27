// Guarda os arquivos do app para abrir sem internet. Os dados da agenda nunca passam por aqui.
const C = "folhinha-1", F = ["./", "index.html", "style.css", "config.js", "dates.js", "store.js", "app.js", "icon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".apk")) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(u.origin + u.pathname, k)); } return r; }).catch(() => caches.match(u.origin + u.pathname)));
});
