import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import sharp from 'sharp';
import * as config from '../lib/pwa/config.ts';
import {checkAppSession} from '../lib/auth/app-resume.ts';
import {pushEnvironment,installationBrowserLink} from '../lib/pwa/install-platform.ts';

test('푸시 첫 동작은 기기, 홈 화면 실행 여부, 브라우저 지원 여부에 따라 정한다',()=>{
  const android='Android Chrome/150 Mobile Safari/537.36', phone='iPhone Mobile Safari', pad='Macintosh Safari';
  for(const installed of [true,false]){
    assert.deepEqual(pushEnvironment(android,5,installed,true),{device:'안드로이드',action:'subscribe'});
    assert.deepEqual(pushEnvironment('Windows NT',0,installed,true),{device:'PC',action:'subscribe'});
    assert.equal(pushEnvironment(pad,0,installed,true).device,'PC');
    assert.equal(pushEnvironment(pad,5,installed,true).action,installed?'subscribe':'home');
    assert.equal(pushEnvironment(phone,5,installed,true).action,installed?'subscribe':'home');
  }
  assert.equal(pushEnvironment(phone,5,false,false).action,'home');
  assert.equal(pushEnvironment(phone,5,true,false).action,'unsupported');
  assert.equal(pushEnvironment(phone+' KAKAOTALK',5,false,false).action,'safari');
  assert.equal(pushEnvironment(android+' KAKAOTALK',5,false,false).action,'chrome');
  assert.equal(pushEnvironment('Windows NT',0,false,false).action,'unsupported');
  const link=installationBrowserLink(android,'https://hub.bnikorea.com','/notifications');
  assert.match(link.href,/^intent:\/\/hub\.bnikorea\.com\/notifications#/);
  assert.doesNotMatch(link.href,/install/);
  assert.equal(installationBrowserLink(android,'http://example.org','/notifications'),null);
});

test('앱 재실행 시 늦게 복원되는 쿠키와 일시 오류를 재확인하고 로그아웃을 존중한다',async()=>{
  await Promise.all([
    [[401,204],'active'],[[503,204],'active'],[[401,401],'signed-out'],[[503,503],'unavailable'],
    [[403],'signed-out'],[[429],'unavailable'],[[200,200],'unavailable'],[[204],'active'],
  ].map(async([statuses,expected])=>{
    let calls=0;
    const result=await checkAppSession(new AbortController().signal,async(url,init)=>{
      assert.equal(url,'/api/auth/session');
      assert.equal(init.cache,'no-store');
      assert.equal(init.credentials,'same-origin');
      return new Response(null,{status:statuses[calls++]});
    });
    assert.equal(result,expected);
    assert.equal(calls,statuses.length);
  }));
  const request=new AbortController();
  const result=await checkAppSession(request.signal,async()=>{request.abort();return new Response(null,{status:204});});
  assert.equal(result,'cancelled');
});

test('Hub 모드에서만 활성화하고 다른 서비스·다른 호스트에서는 차단한다', () => {
  const before = { mode: process.env.BNI_HUB_APP, store: process.env.NEXT_PUBLIC_STORE_BASE };
  try {
    delete process.env.BNI_HUB_APP;
    assert.equal(config.isHubPwaEnabled(), false);
    process.env.BNI_HUB_APP = '1'; process.env.NEXT_PUBLIC_STORE_BASE = '/store';
    for (const host of ['hub.bnikorea.com', 'localhost', '127.0.0.1']) assert.equal(config.isHubPwaRequest(new Request(`https://${host}/sw.js`)), true);
    for (const host of ['pay.bnikorea.com', 'store.bnikorea.com', 'event.bnikorea.com', 'example.com']) assert.equal(config.isHubPwaRequest(new Request(`https://${host}/sw.js`)), false);
    process.env.NEXT_PUBLIC_STORE_BASE = '';
    assert.equal(config.isHubPwaEnabled(), false);
  } finally {
    for (const [key, value] of [['BNI_HUB_APP', before.mode], ['NEXT_PUBLIC_STORE_BASE', before.store]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

test('설치 아이콘의 실제 크기와 시작 주소가 manifest와 일치한다', async () => {
  assert.equal(config.hubManifest.start_url, '/');
  assert.equal(config.hubManifest.scope, '/');
  assert.equal(config.hubManifest.display, 'standalone');
  for (const icon of config.hubManifest.icons) {
    const metadata = await sharp(`public${icon.src}`).metadata();
    assert.equal(`${metadata.width}x${metadata.height}`, icon.sizes);
  }
  const apple = await sharp('public/pwa/apple-touch-icon.png').metadata();
  assert.equal(apple.width, 180);
});

async function worker(host = 'hub.bnikorea.com', windows=[], fail=false) {
  const module = { exports: {} };
  const compiled = ts.transpileModule(await readFile('lib/pwa/worker.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(compiled, { module, exports: module.exports, require: () => config });
  const handlers = {}, stores = new Map(), calls = [];
  const origin = `https://${host}`;
  let offline = false, claimed = 0, skipped = 0;
  const caches = {
    async open(key) {
      if (!stores.has(key)) stores.set(key, new Map());
      const entries = stores.get(key);
      return {
        async addAll(requests) { for (const request of requests) entries.set(new URL(request.url).pathname, new Response('공통 오프라인 안내')); },
        async match(path) { return entries.get(path)?.clone(); },
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(key) { return stores.delete(key); },
  };
  vm.runInNewContext(module.exports.hubWorkerSource, {
    self: { location: new URL(origin), addEventListener: (name, fn) => { handlers[name] = fn; },
      registration:{showNotification:async(title,options)=>{if(fail)throw new Error('blocked');calls.push({title,options});}},
      clients: { matchAll:async()=>windows,claim: async () => { claimed++; },openWindow:async url=>calls.push({url}) }, skipWaiting: () => { skipped++; } },
    caches, URL, Response, Request: class extends Request { constructor(url, init) { super(new URL(url, origin), init); } },
    fetch: async (request, init) => { calls.push({ request, init }); if (offline) throw new Error('offline'); return new Response('실시간 서버 내용'); },
  });
  async function lifecycle(name) { let promise; handlers[name]({ waitUntil: p => { promise = p; } }); await promise; }
  async function fetchPath(path, options = {}) {
    let result;
    handlers.fetch({ request: { url: new URL(path, origin).href, method: 'GET', mode: 'navigate', ...options }, respondWith: p => { result = p; } });
    return result ? await result : undefined;
  }
  return { handlers, stores, calls, lifecycle, fetchPath, setOffline: value => { offline = value; }, counters: () => ({ claimed, skipped }) };
}

test('테스트 알림센터에만 표시 요청 결과를 전달하고 원문은 제외한다',async()=>{
  const host='bni-hub-test.hq-a48.workers.dev',id='00000000-0000-4000-8000-000000000133';
  for(const fail of [false,true]){
    const reports=[];
    const w=await worker(host,[host+'/notifications',host+'/orders','example.org/notifications']
      .map(url=>({url:'https://'+url,postMessage:data=>reports.push({...data})})),fail);
    let result;
    w.handlers.push({data:{json:()=>({id,title:'제목',body:'비공개'})},waitUntil:p=>{result=p;}});
    if(fail)await assert.rejects(result,/blocked/);else await result;
    assert.deepEqual(reports,[{type:'HUB_PUSH_RECEIPT',id,requested:!fail}]);
  }
});

test('푸시 알림을 표시하고 눌렀을 때 서버의 본인 확인 경로만 연다',async()=>{
  const id='00000000-0000-4000-8000-000000000131';
  const w=await worker();
  const event={data:{json:()=>({id,title:'안내',body:'내용',href:'https://example.com'})},waitUntil:p=>p};
  w.handlers.push(event);
  assert.equal(w.calls[0].options.data.id,id);
  w.handlers.notificationclick({notification:{data:{id},close:()=>{}},waitUntil:p=>p});
  assert.equal(w.calls[1].url,'https://hub.bnikorea.com/api/notifications/open?id='+id);
  const other=await worker('store.bnikorea.com');
  other.handlers.push(event);assert.equal(other.calls.length,0);
});

test('캐시에는 공통 안내와 아이콘만 저장하며 개인 화면·회원 자료·RSC를 저장하지 않는다', async () => {
  const w = await worker(); await w.lifecycle('install'); await w.lifecycle('activate');
  for (const path of ['/', '/member', '/library', '/training', '/spaces']) {
    assert.equal(await (await w.fetchPath(path)).text(), '실시간 서버 내용');
    assert.equal(w.calls.at(-1).init.cache, 'no-store');
  }
  assert.equal(await w.fetchPath('/library?_rsc=x', { mode: 'cors' }), undefined);
  const entries = [...w.stores.values()][0];
  assert.equal(entries.size, 5);
  assert.ok([...entries.keys()].every(path => path.startsWith('/pwa/')));
});

test('오프라인 안내가 결제·API·외부 사이트 응답을 대신하지 않는다', async () => {
  const w = await worker(); await w.lifecycle('install'); w.setOffline(true);
  assert.equal(await (await w.fetchPath('/library')).text(), '공통 오프라인 안내');
  for (const path of ['/api/orders', '/store/checkout', '/event/a/checkout', '/payments/confirm', '/orders/1', '/checkout', 'https://pay.bnikorea.com/login']) assert.equal(await w.fetchPath(path), undefined);
  assert.equal(await w.fetchPath('/', { method: 'POST' }), undefined);
});

test('Cloudflare의 확장자 제거 리다이렉트 응답은 새 오프라인 문서로 반환한다',async()=>{
  const w=await worker('bni-hub-test.hq-a48.workers.dev');await w.lifecycle('install');w.setOffline(true);
  const entry=[...w.stores.values()][0];
  const original=new Response('공통 오프라인 안내',{headers:{'Content-Type':'text/html'}});
  const cloned=original.clone.bind(original);
  original.clone=()=>{const result=cloned();Object.defineProperty(result,'redirected',{value:true});return result;};
  entry.set('/pwa/offline.html',original);
  const response=await w.fetchPath('/library');
  assert.equal(response.redirected,false);
  assert.equal(response.headers.get('content-type'),'text/html');
  assert.equal(await response.text(),'공통 오프라인 안내');
});

test('업데이트는 사용자 선택을 기다리며 자기 이름의 이전 캐시만 정리한다', async () => {
  const w = await worker();
  w.stores.set('other-app-cache', new Map()); w.stores.set('bni-hub-pwa-old', new Map());
  await w.lifecycle('install');
  assert.equal(w.counters().skipped, 0);
  await w.lifecycle('activate');
  assert.equal(w.stores.has('other-app-cache'), true); assert.equal(w.stores.has('bni-hub-pwa-old'), false);
  w.handlers.message({ data: { type: 'unknown' } }); assert.equal(w.counters().skipped, 0);
  w.handlers.message({ data: { type: 'HUB_APPLY_UPDATE' } }); assert.equal(w.counters().skipped, 1);
});
