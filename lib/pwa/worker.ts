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
// 잠금 화면에는 회원번호와 결제 상세를 담지 않는다. 이동할 주소는 로그인 확인 후 서버에서 결정한다.
self.addEventListener('push', event => {
  if (!activeHost) return;
  let item;
  try { item = event.data.json(); } catch { return; }
  if (!item || !/^[0-9a-f-]{36}$/i.test(item.id) || typeof item.title !== 'string' || typeof item.body !== 'string') return;
  event.waitUntil((async () => {
    let requested = false;
    try {
      await self.registration.showNotification(item.title, {
        body: item.body, icon: '/pwa/icon-192.png', tag: 'hub-' + item.id, data: {id:item.id},
      });
      requested = true;
    } finally {
      // 열린 알림센터에서만 대조한다. 본문과 회원 정보는 보내거나 기록하지 않는다.
      if (self.location.hostname === 'bni-hub-test.hq-a48.workers.dev') {
        try {
          for (const client of await self.clients.matchAll({type:'window'})) {
            const url = new URL(client.url);
            if (url.origin === self.location.origin && url.pathname === '/notifications') {
              client.postMessage({type:'HUB_PUSH_RECEIPT', id:item.id, requested});
            }
          }
        } catch { /* 수신 상태를 전하지 못해도 알림 표시 결과는 유지한다. */ }
      }
    }
  })());
});
self.addEventListener('notificationclick', event => {
  if (!activeHost) return;
  event.notification.close();
  const id = event.notification.data?.id;
  const path = /^[0-9a-f-]{36}$/i.test(id) ? '/api/notifications/open?id=' + id : '/notifications';
  event.waitUntil(self.clients.openWindow(new URL(path,self.location.origin).href));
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
