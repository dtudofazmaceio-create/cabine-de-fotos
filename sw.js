/* Cabine de Fotos · guarda a página neste aparelho para abrir sem internet.
   Página: abre na hora com a cópia guardada e baixa a versão nova em segundo plano (vale a partir da abertura seguinte).
   Bibliotecas externas (QR Code, recorte de fundo): usa a cópia guardada e só baixa na primeira vez.
   A sincronização (GitHub) e os mapas nunca são guardados. */
const CACHE = 'cabine-v2';
const LIBS = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|storage\.googleapis\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html']).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  if (LIBS.test(r.url)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
      return res;
    })));
    return;
  }

  if (u.origin !== location.origin) return;

  /* página da cabine: abre na hora com a cópia guardada (funciona em Wi-Fi sem internet, que não falha na hora)
     e busca a versão nova em segundo plano para a próxima abertura */
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('./index.html') : null);
    const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => c.match('./index.html'));
  }));
});
