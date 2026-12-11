// Publishes marked fixtures to the LOCAL R2 emulator only. Never accepts a remote URL.
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {parse} from 'dotenv';
const endpoint='http://127.0.0.1:8789/v1/korea';
const vars=await readFile(new URL('../workers/bni-statistics/.dev.vars.local',import.meta.url),'utf8');
const token=parse(vars).WRITE_TOKEN;
if (!token) throw new Error('로컬 게시 인증키가 없습니다.');
const date=new Date();
const day=new Date(date.getTime()+9*3600000).toISOString().slice(0,10);
const data={schemaVersion:1,source:'bni-connect',runId:`preview_${date.getTime()}`,collectedAt:date.toISOString(),
  period:{membershipAsOf:day,businessFrom:'2018-01-01',businessThrough:day.slice(0,7)},
  values:{chapters:99,members:3390,averageChapterSize:34.2,businessEok:19256},
  verification:{passed:true,method:'crosscheck'},preview:true};
const write=()=>fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(data)});
let response=await write();assert.equal(response.status,200,await response.text());
let publicResponse=await fetch(endpoint,{headers:{Origin:'http://127.0.0.1:3021'}});
assert.equal(publicResponse.headers.get('Access-Control-Allow-Origin'),'http://127.0.0.1:3021');
let stored=await publicResponse.json();assert.deepEqual(stored.values,data.values);assert.equal(stored.preview,true);
response=await write();assert.equal((await response.json()).unchanged,true);
response=await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(response.status,401);
console.log('로컬 Worker·R2: 게시 → 공개 조회 → 재전송 → 미인증 차단 검증 완료. 미리보기 숫자만 저장했습니다.');
