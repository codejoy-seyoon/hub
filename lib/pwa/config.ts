export const HUB_PWA_VERSION = '2026-12-12.4';
export const HUB_PWA_HOSTS = ['hub.bnikorea.com', 'bni-hub-test.hq-a48.workers.dev', 'localhost', '127.0.0.1', '[::1]'];

// This repository also builds Store and Event. PWA is an explicit Hub opt-in.
export function isHubPwaEnabled() {
  return process.env.BNI_HUB_APP === '1' && process.env.NEXT_PUBLIC_STORE_BASE !== '';
}

export function isHubPwaRequest(request: Request) {
  return isHubPwaEnabled() && HUB_PWA_HOSTS.includes(new URL(request.url).hostname);
}

export const hubManifest = {
  id: '/', name: 'BNI Hub', short_name: 'BNI Hub', lang: 'ko',
  description: '첫 만남부터 성장까지, BNI 멤버 서비스를 한곳에서.',
  start_url: '/', scope: '/', display: 'standalone',
  background_color: '#ffffff', theme_color: '#ffffff',
  icons: [
    { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/pwa/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
