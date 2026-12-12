import test from 'node:test';
import assert from 'node:assert/strict';
import {readTarget,verifyTarget} from './hub-targets.mjs';

test('테스트, 운영용 Worker와 로그인 시도 횟수 제한은 독립적이며 도메인을 연결하지 않는다',()=>{
  const a=readTarget('test').config,b=readTarget('production').config;
  assert.notEqual(a.name,b.name);
  assert.notEqual(a.ratelimits[0].namespace_id,b.ratelimits[0].namespace_id);
  assert.throws(()=>verifyTarget(a,'production'));
  assert.throws(()=>verifyTarget(b,'test'));
});
test('공개 주소, 개발 로그인, 결제 활성화, 다른 Worker, 평문 비밀값은 검증 전에 거부한다',()=>{
  const {config}=readTarget('production');
  for(const delta of [{routes:['hub.bnikorea.com/*']},{route:'other'},{workers_dev:true},
    {services:[{binding:'WORKER_SELF_REFERENCE',service:'bni-hub-test'}]},
    ...[{HUB_PAY_OAUTH_MODE:'43r02'},{HUB_PAY_OAUTH_MODE:'live'},{HUB_SESSION_KEY:'fake-only'},
       {HUB_COMMERCE_ENABLED:'1'}].map(values=>({vars:{...config.vars,...values}}))])
    assert.throws(()=>verifyTarget({...config,...delta},'production'));
});
