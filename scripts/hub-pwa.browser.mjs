import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp } from 'node:fs/promises';

const base = process.env.PWA_TEST_URL || 'http://127.0.0.1:3012';
await mkdir('test-results/pwa', { recursive: true });
const profile = await mkdtemp('test-results/pwa/profile-');
const context = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true, viewport: { width: 1440, height: 1000 } });
// Exercise the retained legacy event path without triggering an OS install in tests.
await context.addInitScript(()=>Object.defineProperty(navigator,'install',{value:undefined,configurable:true}));
const page = await context.newPage();
try {
  await mkdir('test-results/pwa', { recursive: true });
  const response = await page.goto(`${base}/install`);
  assert.equal(response.status(), 200);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.equal(await page.getByRole('button', { name: '새 버전 적용', exact: true }).count(), 0);
  assert.equal(await page.locator('link[rel="manifest"]').getAttribute('href'), '/manifest.webmanifest');
  const manifest = await (await context.request.get(`${base}/manifest.webmanifest`)).json();
  assert.equal(manifest.name, 'BNI Hub'); assert.equal(manifest.display, 'standalone');
  const swResponse = await context.request.get(`${base}/sw.js`);
  assert.match(swResponse.headers()['cache-control'], /no-store/);
  // Check the Chromium installability diagnostics without installing in a user profile.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Page.enable');
  const diagnostics = await cdp.send('Page.getInstallabilityErrors');
  assert.deepEqual(diagnostics.installabilityErrors, []);
  await page.screenshot({ path: 'test-results/pwa/install-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: 'test-results/pwa/install-mobile.png', fullPage: true });
  // Exercise the browser event contract, not a claim of an OS-level install.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => {};
    event.userChoice = Promise.resolve({ outcome: 'dismissed' });
    window.dispatchEvent(event);
  });
  await page.getByRole('link', { name: 'BNI Hub 설치하기', exact: true }).click();
  await page.getByText('나중에 설치해도 괜찮아요.', { exact: false }).waitFor();
  await page.goto(`${base}/guide`);
  assert.equal(await page.locator('section[aria-label="전체 서비스"] > a').count(), 12);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: 'test-results/pwa/guide-mobile.png', fullPage: true });
  await page.goto(`${base}/member`);
  await page.goto(`${base}/library`);
  const cached = await page.evaluate(async () => {
    const names = (await caches.keys()).filter(key => key.startsWith('bni-hub-pwa-'));
    return (await Promise.all(names.map(async name => (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname)))).flat();
  });
  assert.equal(cached.length, 5); assert.ok(cached.every(path => path.startsWith('/pwa/')));
  await context.setOffline(true);
  await page.goto(`${base}/library`);
  await page.getByText('연결을 잠시', { exact: false }).waitFor();
  assert.equal(await page.locator('img').evaluate(img => img.complete && img.naturalWidth > 0), true);
  await page.screenshot({ path: 'test-results/pwa/offline-mobile.png', fullPage: true });
  await context.setOffline(false);
  await page.getByRole('link', { name: '다시 연결하기' }).click();
  await page.getByRole('button', { name: '전체 메뉴 열기' }).click();
  await page.getByRole('link', { name: '전체 서비스 이용 안내' }).waitFor();
  assert.equal((await context.request.get(`${base}/member/preview`)).status(), 404);
  assert.equal((await context.request.get(`${base}/notifications/preview`)).status(), 404);
  assert.equal((await context.request.get(`${base}/api/notifications`)).status(), 401);
  // Change only the worker URL in this isolated test profile to exercise waiting/update UI.
  await page.evaluate(() => navigator.serviceWorker.register('/sw.js?update-check=1', { scope: '/' }).then(() => true));
  const apply = page.getByRole('button', { name: '새 버전 적용', exact: true });
  await apply.waitFor({ timeout: 10000 });
  await Promise.all([page.waitForEvent('load'), apply.click()]);
  await page.getByRole('button', { name: '전체 메뉴 열기' }).waitFor();
  console.log('통과: manifest·설치 가능성·등록·모바일·설치 취소·12개 서비스 안내·개인 캐시 제외·오프라인·복구·업데이트 적용·운영 미리보기 차단');
} catch(error) {
  console.error('PWA 검사 실패 위치',page.url());
  console.error('메뉴 상태',await page.locator('#one-header-navigation').evaluateAll(nodes=>nodes.map(node=>({hidden:node.hidden,text:node.innerText}))).catch(()=>[]));
  await page.screenshot({path:'test-results/pwa/failure.png',fullPage:true}).catch(()=>{});
  throw error;
} finally { await context.close(); }
