import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import {randomBytes} from 'node:crypto';
import * as cryptoModule from '../lib/auth/pay-session.ts';
import * as authConfig from '../lib/auth/pay-oauth.ts';
import * as payModule from '../lib/auth/pay-client.ts';

async function bridge({revoked=false,foreign=false,missingMirror=false,mode="hub-only"}={}){
  const id=cryptoModule.payAuthIdentity('pay-a');let user=null,link=null;
  const writes=[],cookies=[];
  if(revoked)link={pay_user_id:'pay-a',revoked_at:'2026-12-12T00:00:00Z'};
  if(foreign)user={id:id.id,email:id.email,app_metadata:{pay_user_id:'pay-other'}};
  const admin={from(table){const q={select(){return q;},eq(){return q;},async maybeSingle(){return {data:table==='pay_user'?(missingMirror?null:{bubble_id:'pay-a'}):link,error:null};},async upsert(row){writes.push({table,row});link=row;return{error:null};}};return q;},auth:{admin:{
    async getUserById(){return{data:{user},error:user?null:{status:404}};},
    async createUser(value){writes.push({createUser:value});user=value;return{data:{user},error:null};},
    async generateLink(){writes.push({generateLink:true});return{data:{user,properties:{hashed_token:'internal-test-token'}},error:null};},
  }}};
  const module={exports:{}};
  const secret=randomBytes(32).toString('base64url');
  const source=ts.transpileModule(await readFile('lib/auth/hub-session-server.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  vm.runInNewContext(source,{module,exports:module.exports,process:{env:{BNI_HUB_APP:'1',HUB_PAY_AUTH_ENABLED:'1',NODE_ENV:'production',HUB_DEPLOYMENT_STAGE:'production',HUB_PAY_OAUTH_MODE:mode,HUB_PAY_OAUTH_ID:'id-test',HUB_PAY_OAUTH_SECRET:'fake-only',HUB_SESSION_KEY:secret,HUB_SUPABASE_SECRET_KEY:'fake-only',HUB_PAY_API_BASE:'https://pay.bnikorea.com/api/1.1/wf'}},Date,Buffer,
    require(name){
      if(name==='@/lib/notifications/device-server')return {detachDevice:async keepUser=>writes.push({keepUser})};
      if(name==='server-only')return{};if(name==='react')return{cache:f=>f};if(name==='next/headers')return{cookies:async()=>({getAll:()=>[],set:(...args)=>cookies.push(args)})};if(name==='@supabase/supabase-js')return{createClient:()=>admin};if(name==='@supabase/ssr')return{createServerClient:()=>({auth:{verifyOtp:async()=>({data:{user},error:null})}})};if(name==='./pay-oauth')return authConfig;if(name==='./pay-client')return payModule;if(name==='./pay-session')return cryptoModule;throw new Error(name);},
  });
  return{run:(viaPay=false)=>module.exports.establishHubSession({identity:{pay_user_id:'pay-a',name:'테스트'},user_id:'pay-a',token:'test-token-1234567890',expires:86400},viaPay),writes,cookies,session:()=>cryptoModule.openPaySession(cookies[0]?.[1],secret)};
}
test('운영은 지정한 방식의 세션만 발급하고 개발용 설정과 잘못된 인증 경로를 거부한다',async()=>{
  for(const mode of ['hub-only','live']){
    const b=await bridge({mode});
    await assert.rejects(b.run(mode!=='live'));
    assert.equal(b.writes.length,0);
    await b.run(mode==='live');
    assert.equal(b.session().viaPay,mode==='live');
    assert.equal(b.cookies[0][0],'__Host-bni-pay-session');
    assert.equal(b.cookies[0][2].secure,true);
    assert.equal(b.cookies[0][2].maxAge,8*3600);
  }
  const trial=await bridge({mode:'43r02'});
  await assert.rejects(trial.run(true));
  await assert.rejects(trial.run(false));
  assert.equal(trial.writes.length,0);
});
test('운영 쿠키는 변조하거나 다른 환경의 키로 읽을 수 없다',async()=>{
  const b=await bridge();
  await b.run();
  assert.equal(cryptoModule.openPaySession(b.cookies[0][1],randomBytes(32).toString('base64url')),null);
  b.cookies[0][1]='bad-cookie';
  assert.equal(b.session(),null);
});

test('인증 후 내부 계정과 Pay ID 매핑만 생성하고 로그인 쿠키를 발급한다',async()=>{
  const b=await bridge();await b.run();
  assert.equal(b.writes.filter(x=>x.createUser).length,1);
  assert.equal(b.writes.find(x=>x.table)?.row.pay_user_id,'pay-a');
  assert.deepEqual(b.writes.filter(x=>x.keepUser).map(x=>x.keepUser),['pay-a']);
  assert.equal(b.cookies.length,1);assert.equal(b.cookies[0][2].httpOnly,true);
  await b.run();assert.equal(b.writes.filter(x=>x.createUser).length,1);
});
test('회수된 연결·타인 계정·아직 수집되지 않은 Pay ID에는 세션을 발급하지 않는다',async()=>{
  for(const input of [{revoked:true},{foreign:true},{missingMirror:true}]){
    const b=await bridge(input);await assert.rejects(b.run());assert.equal(b.cookies.length,0);assert.equal(b.writes.length,0);
  }
});
