import { HUB_PWA_HOSTS, HUB_PWA_VERSION } from './config';

// Bundled as text for Cloudflare too: no filesystem access at runtime.
export const hubWorkerSource = `
'use strict';
const CACHE = 'bni-hub-pwa-${HUB_PWA_VERSION}';
const PREFIX = 'bni-hub-pwa-';
const OFFLINE = '/pwa/offline.html';
const ASSETS = [OFFLINE, '/pwa/icon-192.png', '/pwa/icon-512.png', '/pwa/icon-maskable-512.png', '/pwa/apple-touch-icon.png'];
const ALLOWED_HOSTS = ${JSON.stringify(HUB_PWA_HOSTS)};
const activeHost = ALLOWED_HOSTS.includes(self.location.hostname);

self.addEventListener('install', event => {
  if (!activeHost) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(path, {cache: 'reload'})));
  })());
  // An updated worker waits until the user chooses to apply it.
});
self.addEventListener('activate', event => {
  if (!activeHost) return;
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (activeHost && event.data?.type === 'HUB_APPLY_UPDATE') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (!activeHost || url.origin !== self.location.origin || request.method !== 'GET') return;

  if (!url.search && ASSETS.includes(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(url.pathname)) || fetch(request);
    })());
    return;
  }
  // Never cache API, session, payment, RSC payloads, HTML or member content.
  // Store/Event/payment URLs are entirely outside this worker's fallback logic.
  if (/^\\/(api|store|event|orders|payments|checkout)(\\/|$)/.test(url.pathname)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try { return await fetch(request, {cache: 'no-store'}); }
      catch {
        const fallback = await (await caches.open(CACHE)).match(OFFLINE);
        // Cloudflare Assets redirects *.html to its extensionless URL. A cached
        // redirected Response cannot answer a navigation with redirect=manual.
        // Re-wrap the body to remove that response URL/redirect metadata.
        if (fallback) return new Response(fallback.body, {status: fallback.status, headers: fallback.headers});
        return new Response('인터넷 연결을 확인하고 다시 열어 주세요.', {
          status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store'}
        });
      }
    })());
  }
});
`;
