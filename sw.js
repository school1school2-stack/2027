/* Scope-specific static cache: never touches localStorage or another GitHub Pages project. */
const SCOPE = self.registration.scope;
const PREFIX = 'abu-nawaf-calendar-pwa:' + SCOPE + ':';
const CACHE = PREFIX + 'v1';
const HOME = new URL('./', SCOPE).href;
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable.png', './icon-180.png'].map(p => new URL(p, SCOPE).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(url => new Request(url, {cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await Promise.all((await caches.keys()).filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isHome = url.origin === new URL(SCOPE).origin &&
    (url.pathname === new URL(HOME).pathname || url.pathname === new URL('index.html', SCOPE).pathname);
  if (request.mode === 'navigate' && isHome) {
    // Network first: a GitHub Pages update is picked up on the next online launch.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request, {cache:'no-cache'});
        if (response.ok) {
          await cache.put(HOME, response.clone());
          return response;
        }
        return (await cache.match(HOME)) || response;
      } catch {
        return (await cache.match(HOME)) || (await cache.match(new URL('index.html',SCOPE).href)) ||
          new Response('التقويم غير متاح دون اتصال قبل التحميل الأول.', {status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
    return;
  }
  // Font resources are optional. The app also has native system-font fallbacks.
  const isFont = ['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname);
  if (!SHELL.includes(url.href) && !isFont) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') {
        try { await cache.put(request,response.clone()); } catch {}
      }
      return response;
    } catch {
      return (await cache.match(request)) || Response.error();
    }
  })());
});
