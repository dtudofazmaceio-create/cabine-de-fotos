/* Cabine de Fotos · guarda a página neste aparelho para abrir sem internet.
   Página: com internet abre sempre a versão mais nova; sem internet (ou Wi-Fi sem internet) abre a cópia guardada em até 3 s.
   Bibliotecas externas (QR Code, recorte de fundo, detector de rostos): usa a cópia guardada e só baixa na primeira vez.
   A sincronização (GitHub) e os mapas nunca são guardados. */
const CACHE = 'cabine-v11';
const LIBS = /^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|storage\.googleapis\.com)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html', './manifest.webmanifest', './app/icon-192.png', './app/icon-512.png', './app/maskable-512.png', './app/icon.svg', './app/favicon-64.png', './app/apple-touch-icon.png', './app/qrcode.min.js']).catch(() => {})));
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

  /* página da cabine: com internet, sempre a versão mais nova (espera no máximo 3 s);
     sem internet ou Wi-Fi sem internet, abre a cópia guardada */
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('./index.html') : null);
    const net = fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) c.put(r, res.clone()); return res; });
    if (!hit) return net.catch(async () => (r.mode === 'navigate' ? await c.match('./index.html') : null) || Response.error());
    const timeout = new Promise(ok => setTimeout(() => ok(null), 3000));
    const res = await Promise.race([net.catch(() => null), timeout]);
    if (res && res.ok) return res;
    e.waitUntil(net.catch(() => {}));
    return hit;
  }));
});
