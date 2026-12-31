// Guarda os arquivos do app para abrir sem internet. Os dados da agenda nunca passam por aqui.
const C = "folhinha-4", F = ["./", "index.html", "style.css", "config.js", "dates.js", "store.js", "theme.js", "alarm.js", "widget.js", "news.js", "toque.wav", "app.js", "icon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: "no-cache" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url), page = e.request.mode === "navigate";
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith(".apk")) return;
  const key = page ? u.origin + u.pathname : u.href; // o código do convite no endereço não entra no cache
  e.respondWith(fetch(page ? u.href : e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const k = r.clone(); caches.open(C).then(c => c.put(key, k)); } return r; }).catch(() => caches.match(key)));
});
