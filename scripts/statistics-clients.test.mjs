import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {validateSnapshot,snapshotStatus} from '../lib/statistics/contract.mjs';

const fixture = () => {
  const date=new Date(), day=new Date(date.getTime()+9*3600000).toISOString().slice(0,10);
  return {schemaVersion:1,source:'bni-connect',runId:'test_client_0001',collectedAt:date.toISOString(),
    period:{membershipAsOf:day,businessFrom:'2018-01-01',businessThrough:day.slice(0,7)},
    values:{chapters:101,members:3412,averageChapterSize:33.8,businessEok:19999},
    verification:{passed:true,method:'crosscheck'},preview:false};
};
test('CMS는 공통 값을 우선하고 네트워크 실패에도 마지막 검증값·글로벌 값을 유지한다',async()=>{
  const source=readFileSync(new URL('../design/cms-entry/stats-source.js',import.meta.url),'utf8');
  const status={textContent:''},events=[],intervals=[];
  let now=Date.now(),failure=false;
  const root={dataset:{statisticsUrl:'https://stats.bnikorea.com/v1/korea'},querySelector:()=>status,dispatchEvent:e=>events.push(e.detail)};
  const window={BNIStatistics:{validateSnapshot,snapshotStatus},kchapterValue:99,kmembershipValue:3390,kbusinessValue:19256,addEventListener(){}};
  const document={hidden:false,getElementById:()=>root,querySelectorAll:()=>[
    {querySelector:sel=>sel.endsWith('__label')?{textContent:'회원'}:{textContent:'299K',getAttribute:()=>null}}
  ],addEventListener(){}};
  vm.runInNewContext(source,{window,document,URL,AbortController,setTimeout,clearTimeout,
    Date:class extends Date{static now(){return now;}},
    fetch:async()=>{if(failure)throw Error('offline');return {ok:true,json:async()=>fixture()};},
    CustomEvent:class{constructor(_,opts){this.detail=opts.detail;}},setInterval:fn=>intervals.push(fn),clearInterval(){}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.at(-1).korea.chapters,101);assert.equal(events.at(-1).global.members,299000);
  assert.equal(root.dataset.statisticsSource,'cloudflare');assert.match(status.textContent,/집계/);
  failure=true;now+=16000;intervals.forEach(fn=>fn());
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.at(-1).korea.members,3412);assert.match(status.textContent,/최신 확인 지연/);
});
test('감시 프로그램은 CMS HTML 대신 검증된 공통 집계와 날짜를 읽는다',()=>{
  const source=readFileSync(new URL('../ops/connect-statistics/watchdog-fetch.gs',import.meta.url),'utf8');
  let data=fixture();
  const sandbox={LIVE_URL:'https://stats.example/v1/korea',UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(data)})},
    Utilities:{formatDate:d=>new Date(d.getTime()+9*3600000).toISOString().slice(0,10)}};
  vm.createContext(sandbox);vm.runInContext(source,sandbox);
  assert.equal(sandbox._fetchLive().membership,3412);
  data.preview=true;assert.throws(()=>sandbox._fetchLive(),/운영 통계/);
  data=fixture();data.period.businessThrough='2000-01';assert.throws(()=>sandbox._fetchLive(),/기간/);
});
