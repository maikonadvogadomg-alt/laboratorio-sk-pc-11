/* Caça-Bug — service worker: deixa instalar como app e abrir sem internet.
   Sempre busca a versão nova primeiro; a cópia guardada só é usada sem internet. */
const CACHE = 'caca-bug-v28';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('caca-bug-') && k !== CACHE) await caches.delete(k); // o cb-vfs fica
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  // 2.0: ▶ Abrir o app — os arquivos do projeto ficam no "disco" cb-vfs (vfs/<projeto>/...)
  if (new URL(r.url).pathname.indexOf('/vfs/') >= 0) {
    e.respondWith((async () => {
      const c = await caches.open('cb-vfs');
      const u = new URL(r.url); u.search = ''; u.hash = '';
      let g = await c.match(u.href);
      if (!g && u.pathname.endsWith('/')) g = await c.match(u.href + 'index.html');
      if (!g && !/\.[a-z0-9]+$/i.test(u.pathname)) g = await c.match(u.href.replace(/\/?$/, '/index.html'));
      return g || new Response('Arquivo não encontrado no projeto: ' + decodeURIComponent(u.pathname.split('/vfs/')[1] || ''), { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.ok && res.type === 'basic') { const c = await caches.open(CACHE); c.put(r, res.clone()).catch(() => {}); }
      return res;
    } catch (err) {
      const g = await caches.match(r, { ignoreSearch: true });
      if (g) return g;
      throw err;
    }
  })());
});
