import test from 'node:test';
import assert from 'node:assert/strict';
import {parseGlobal,readGlobal} from '../workers/bni-statistics/src/global.mjs';
import {validateGlobalSnapshot} from '../lib/statistics/contract.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const html = `<div class="bni-global-stats__item"><span class="bni-global-stats__value">10945</span><span class="bni-global-stats__label">&#52309;&#53552;</span></div><div class="bni-global-stats__item"><span class="bni-global-stats__value">299K</span><span class="bni-global-stats__label">&#54924;&#50896;</span></div>`;
test('공식 CMS에서 챕터·멤버만 읽고 축약 숫자를 변환한다',()=>{
  assert.deepEqual(parseGlobal(html).values,{chapters:10945,members:299000});
  assert.throws(()=>parseGlobal(html.replace('299K','invalid')));
  assert.throws(()=>parseGlobal(html.replace('bni-global-stats__label','other')));
  assert.throws(()=>parseGlobal(html+html.replace('299K','300K')));
});
test('원본 조회는 5분 캐시, 조회 실패에는 이전 정상값과 지연 상태를 반환한다',async()=>{
  let stored=null,calls=0,fail=false;
  const env={STATISTICS:{get:async()=>stored?{json:async()=>stored,httpEtag:'"1"'}:null,put:async(_,body)=>{stored=JSON.parse(body);return {};}}};
  const fetcher=async()=>{calls++;if(fail)throw Error('offline');return new Response(html);};
  const now=Date.now();
  const first=await readGlobal(env,fetcher,now);
  await readGlobal(env,fetcher,now+1000);assert.equal(calls,1);
  fail=true;
  const later=await readGlobal(env,fetcher,now+301000);
  assert.deepEqual(later.values,first.values);assert.equal(later.checkedAt,first.checkedAt);assert.equal(later.upstreamUnavailable,true);
  stored=null;await assert.rejects(readGlobal(env,fetcher,now+302000));
});
test('운영 미리보기에 고정 통계와 시험 모드가 없다',()=>{
  const page=readFileSync(new URL('../design/cms-frontdoor-preview.html',import.meta.url),'utf8');
  assert.doesNotMatch(page,/bni-preview-source|data-preview="true"|var kchapterValue\s*=/);
  assert.match(page,/https:\/\/stats\.bnikorea\.com\/v1\/global/);
  assert.match(page,/data-statistics-mode="live"/);
});
test('글로벌 클라이언트는 새 수치를 반영하고 네트워크 실패 뒤에도 유지한다',async()=>{
  const source=readFileSync(new URL('../design/cms-entry/stats-source.js',import.meta.url),'utf8');
  const events=[],intervals=[],label={};let fail=false,now=Date.now();
  const data=parseGlobal(html,now);
  const root={dataset:{globalStatisticsUrl:'https://stats.bnikorea.com/v1/global'},querySelector:sel=>sel==='.bni-entry-global'?label:null,dispatchEvent:event=>events.push(event.detail)};
  const sandbox={window:{BNIStatistics:{validateGlobalSnapshot},addEventListener(){}},document:{hidden:false,getElementById:()=>root,querySelectorAll:()=>[],addEventListener(){}},URL,AbortController,setTimeout,clearTimeout,
    Date:class extends Date{static now(){return now;}},CustomEvent:class{constructor(_,options){this.detail=options.detail;}},setInterval:fn=>intervals.push(fn),clearInterval(){},fetch:async()=>{if(fail)throw Error('offline');return {ok:true,json:async()=>data};}};
  vm.runInNewContext(source,sandbox);await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.at(-1).global.members,299000);assert.equal(root.dataset.globalStatisticsSource,'cms-live-feed');
  fail=true;now+=16000;intervals.forEach(fn=>fn());await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.at(-1).global.chapters,10945);assert.match(label.title,/최신 확인 지연/);
});
