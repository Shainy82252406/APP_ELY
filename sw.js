/* Voces en Acción: guarda la app para abrirla sin internet. Siempre busca primero la versión nueva. */
const C="vea-v23",F=["./","index.html","cabina.html","manifest.webmanifest","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||!r.url.startsWith(self.location.origin)||/videos_cabina\.json/.test(r.url)||!r.url.startsWith(self.location.origin)||/videos_cabina\.json/.test(r.url)||r.headers.has("range")||/\.(mp4|webm|mov)(\?|$)/i.test(r.url))return;e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{});return res}).catch(()=>caches.match(r).then(x=>x||caches.match("index.html"))))});
