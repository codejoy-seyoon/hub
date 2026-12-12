import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

export function readTarget(stage) {
  assert.ok(['production','test'].includes(stage));
  const file='wrangler.hub-'+stage+'.jsonc';
  const config=JSON.parse(readFileSync(file,'utf8').replace(/^\s*\/\/.*$/gm,''));
  verifyTarget(config,stage);
  return {config,file};
}

export function verifyTarget(config,stage) {
  assert.ok(['production','test'].includes(stage));
  const testing=stage==='test';
  const name='bni-hub-'+stage;
  assert.equal(config.name,name);
  assert.equal(config.account_id,'a48a48d0d7bd246d4ad0ddfcba935356');
  assert.equal(config.main,'.open-next/worker.js');
  assert.deepEqual(config.assets,{directory:'.open-next/assets',binding:'ASSETS'});
  assert.deepEqual(config.services,[{binding:'WORKER_SELF_REFERENCE',service:name}]);
  assert.deepEqual(config.routes,[]);
  assert.ok(!config.route&&!config.env&&!config.triggers&&!config.build);
  assert.equal(config.workers_dev,testing);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.ratelimits,[{name:'HUB_LOGIN_LIMIT',namespace_id:testing?'2026121201':'2026121202',simple:{limit:6,period:60}}]);
  const allowed={BNI_HUB_APP:'1',NEXT_PUBLIC_STORE_BASE:'/store',HUB_DEPLOYMENT_STAGE:stage,
    HUB_PAY_OAUTH_MODE:testing?'43r02':'hub-only'};
  if(!testing)Object.assign(allowed,{
    HUB_PAY_AUTH_ENABLED:'1',HUB_PAY_API_BASE:'https://pay.bnikorea.com/api/1.1/wf',
    HUB_LIBRARY_ENABLED:'1',HUB_COMMERCE_ENABLED:'0',
  });
  // 설정 실수 시 값이나 키를 로그에 남기지 않는다.
  if(Object.keys(allowed).length!==Object.keys(config.vars).length ||
    Object.entries(allowed).some(([key,value])=>config.vars[key]!==value))
    throw new Error('Hub '+stage+' 설정이 승인한 범위와 다릅니다.');
}
