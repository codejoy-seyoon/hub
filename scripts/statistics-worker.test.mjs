import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../workers/bni-statistics/src/worker.mjs';
import {validateSnapshot,snapshotStatus} from '../lib/statistics/contract.mjs';

const TOKEN='test-only-token-000000000000000000000000';
function sample(offset=0,id='run_example_0001') {
  const collectedAt=new Date(Date.now()-60000+offset).toISOString();
  const date=new Date(Date.parse(collectedAt)+9*3600000).toISOString().slice(0,10);
  return {schemaVersion:1,source:'bni-connect',runId:id,collectedAt,
    period:{membershipAsOf:date,businessFrom:'2018-01-01',businessThrough:date.slice(0,7)},
    values:{chapters:99,members:3390,averageChapterSize:34.2,businessEok:19256},
    verification:{passed:true,method:'crosscheck'},preview:false};
}
class Bucket {
  items=new Map(); count=0;
  async get(key){const item=this.items.get(key);return item?{...item,json:async()=>JSON.parse(item.body)}:null;}
  async put(key,body,options={}){
    const old=this.items.get(key);const condition=options.onlyIf;
    if(condition?.get('If-None-Match')==='*'&&old)return null;
    if(condition?.has('If-Match')&&old?.httpEtag!==condition.get('If-Match'))return null;
    const item={body,httpEtag:`"${++this.count}"`};this.items.set(key,item);return item;
  }
}
function setup(){return {STATISTICS:new Bucket(),WRITE_TOKEN:TOKEN,ALLOW_PREVIEW:'false',ALLOWED_ORIGINS:'https://bnikorea.com'};}
function put(data,token=TOKEN,headers={}){return new Request('https://stats.example/v1/korea',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...headers},body:JSON.stringify(data)});}
const get=()=>new Request('https://stats.example/v1/korea');
test('게시 인증·브라우저 쓰기·미검증 데이터는 거부한다',async()=>{
  const env=setup();
  assert.equal((await worker.fetch(put(sample(),'wrong'),env)).status,401);
  assert.equal((await worker.fetch(put(sample(),TOKEN,{Origin:'https://bnikorea.com'}),env)).status,401);
  const invalid=sample();invalid.verification.passed=false;
  assert.equal((await worker.fetch(put(invalid),env)).status,422);
  assert.equal((await worker.fetch(get(),env)).status,503);
});
test('숫자·기간·평균·추가 개인정보·미리보기·미래 시각 검증',()=>{
  for (const change of [s=>s.values.members=-1,s=>s.values.chapters='99',s=>s.values.averageChapterSize=30,
    s=>s.values.email='member@example.com',s=>s.period.membershipAsOf='2000-01-01',s=>s.preview=true,
    s=>s.collectedAt=new Date(Date.now()+3600000).toISOString()]){
    const data=sample();change(data);assert.throws(()=>validateSnapshot(data));
  }
});
test('공개 응답에는 승인된 집계만 있고 원본 개인정보가 없다',async()=>{
  const env=setup(),data=sample();
  assert.equal((await worker.fetch(put(data),env)).status,200);
  const response=await worker.fetch(new Request('https://stats.example/v1/korea',{headers:{Origin:'https://bnikorea.com'}}),env);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://bnikorea.com');
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  const body=await response.json();assert.deepEqual(body.values,data.values);assert.equal(body.stale,false);
  assert.equal((await worker.fetch(new Request('https://stats.example/v1/korea',{headers:{Origin:'https://unrelated.example'}}),env)).status,403);
});
test('같은 실행 재전송은 성공, 같은 번호 다른 숫자와 과거 결과는 거부',async()=>{
  const env=setup(),data=sample();await worker.fetch(put(data),env);
  assert.equal((await (await worker.fetch(put(data),env)).json()).unchanged,true);
  const changed=structuredClone(data);changed.values.businessEok++;
  assert.equal((await worker.fetch(put(changed),env)).status,409);
  assert.equal((await worker.fetch(put(sample(-10000,'older_run_0001')),env)).status,409);
});
test('동시 게시에도 늦은 집계가 이전 결과에 덮어써지지 않는다',async()=>{
  const env=setup();
  await Promise.all([worker.fetch(put(sample(-1000,'race_old_0001')),env),worker.fetch(put(sample(0,'race_new_0001')),env)]);
  assert.equal((await (await worker.fetch(get(),env)).json()).runId,'race_new_0001');
});
test('잘못된 새 값이 들어와도 이전 정상값 유지',async()=>{
  const env=setup(),data=sample();await worker.fetch(put(data),env);
  const invalid=sample(10000,'invalid_00001');invalid.values.members=0;
  await worker.fetch(put(invalid),env);
  assert.equal((await (await worker.fetch(get(),env)).json()).runId,data.runId);
});
test('크기 제한·실패 응답·미등록 메서드',async()=>{
  const env=setup();
  assert.equal((await worker.fetch(put({payload:'x'.repeat(10000)}),env)).status,422);
  assert.equal((await worker.fetch(new Request('https://stats.example/v1/korea',{method:'DELETE'}),env)).status,405);
  env.STATISTICS.get=async()=>{throw new Error('private-storage-detail');};
  const response=await worker.fetch(get(),env);assert.equal(response.status,503);assert.doesNotMatch(await response.text(),/private-storage-detail/);
});
test('집계 기준시각과 장애 상태를 구분해서 표시',()=>{
  const data=sample(-40*3600000);assert.match(snapshotStatus(data),/갱신 확인 중/);
  assert.match(snapshotStatus(data,true),/최신 확인 지연/);
  assert.match(snapshotStatus({...data,preview:true}),/미리보기 자료/);
});
