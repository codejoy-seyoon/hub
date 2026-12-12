import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {payOAuthConfig, startPayAuthorization, verifyPayCallback, exchangePayCode} from '../lib/auth/pay-oauth.ts';
import {openPaySession,openTrialSession,sealPaySession,sealTrialSession} from '../lib/auth/pay-session.ts';
import {randomBytes,randomUUID} from 'node:crypto';
import {servicePath,afterLogin} from '../lib/auth/hub-destinations.ts';
import {PayClient} from '../lib/auth/pay-client.ts';
import {decideHubAccess} from '../lib/auth/hub-policy.ts';

const params={BNI_HUB_APP:'1',HUB_DEPLOYMENT_STAGE:'test',HUB_PAY_AUTH_ENABLED:'1',
  HUB_PAY_OAUTH_MODE:'43r02',HUB_PAY_OAUTH_ID:'app-id',HUB_PAY_OAUTH_SECRET:'mock-only'};
const config=payOAuthConfig(params);

test('개발용 세션은 운영 세션과 분리하고 동일한 Pay 버튼이 Hotfix로 돌아간다',()=>{
  const key=randomBytes(32).toString('base64url');
  const session={payUserId:'a',token:'mock-token-1234567890',expiresAt:60000};
  const trial=sealTrialSession(session,key),real=sealPaySession({...session,authUserId:randomUUID()},key);
  assert.deepEqual(openTrialSession(trial,key,1000),session);
  assert.equal(openTrialSession(trial,key,60000),null);
  assert.equal(openPaySession(trial,key,1000),null);
  assert.equal(openTrialSession(real,key,1000),null);
  assert.equal(servicePath('https://pay.bnikorea.com/',true,true),config.pay+'/');
  assert.equal(servicePath('https://pay.bnikorea.com/',true,false),'https://pay.bnikorea.com/');
});

test('인증된 회원은 내부 스토어와 이벤트를 열고 외부 서비스에 인증 정보를 보내지 않는다',()=>{
  for (const name of ['store','event']){
    const address='https://'+name+'.bnikorea.com';
    assert.equal(servicePath(address,true),'/'+name);
    assert.equal(servicePath(address,false),address);
  }
  assert.equal(servicePath('https://other.invalid',true),'https://other.invalid');
  for (const input of ['https://other.invalid','//other.invalid','constructor',['orders'],undefined])
    assert.equal(afterLogin(input),'/notifications');
  assert.equal(afterLogin('library'),'/library');
  assert.equal(afterLogin('orders'),'/orders');
});

test('시험용 OAuth 설정은 다른 배포나 필수 항목 누락 시 꺼진다',()=>{
  for (const key of Object.keys(params))assert.equal(payOAuthConfig({...params,[key]:''}),null);
  assert.equal(payOAuthConfig({...params,HUB_DEPLOYMENT_STAGE:'production'}),null);
  assert.equal(config.trial,true);
});

test('복귀 주소와 단일 state, 만료, 시험 브랜치, 접속 브라우저를 대조한다',()=>{
  const first=startPayAuthorization(config,'orders',1000);
  const callback=new URL(config.callback);
  callback.searchParams.set('code','test-code');
  callback.searchParams.set('state',first.url.searchParams.get('state'));
  assert.equal(first.url.href.includes(params.HUB_PAY_OAUTH_SECRET),false);
  assert.equal(first.url.pathname,'/version-43r02/api/1.1/oauth/authorize');
  assert.equal(first.url.searchParams.get('redirect_uri'),config.callback);
  assert.equal(verifyPayCallback(config,first.cookie,callback,2000).to,'orders');
  assert.equal(verifyPayCallback(config,first.cookie,callback,301000),null);
  assert.equal(verifyPayCallback(config,first.cookie,new URL('https://other.invalid'+callback.pathname+callback.search),2000),null);
  assert.equal(verifyPayCallback(config,startPayAuthorization(config,'orders',1000).cookie,callback,2000),null);
  assert.equal(verifyPayCallback({...config,trial:false},first.cookie,callback,2000),null);
  callback.searchParams.append('state','x');
  assert.equal(verifyPayCallback(config,first.cookie,callback,2000),null);
  callback.searchParams.delete('state');
  assert.equal(verifyPayCallback(config,first.cookie,callback,2000),null);
});

test('코드 교환은 서버에서만 처리하고 본인 확인의 Pay ID가 다르면 중단한다',async()=>{
  const flow={code:'test-code',verifier:'verifier'};
  const creds=await exchangePayCode(config,flow,async(url,options)=>{
    assert.equal(url,config.pay+'/api/1.1/oauth/access_token');
    assert.equal(options.method,'POST');
    assert.equal(options.redirect,'manual');
    assert.equal(options.body.get('code_verifier'),flow.verifier);
    return Response.json({uid:'member-a',access_token:'mock-token-only-1234',expires_in:3600});
  });
  for(const id of ['member-a','member-b']){
    const client=new PayClient(config.pay+'/api/1.1/wf',async()=>Response.json({status:'success',response:{name:'시험',pay_user_id:id}}));
    if(id==='member-a')assert.equal((await client.verifyCredentials(creds)).user_id,id);
    else await assert.rejects(client.verifyCredentials(creds),{code:'identity_mismatch'});
  }
  await assert.rejects(exchangePayCode(config,flow,async()=>Response.redirect('https://other.invalid',307)));
});

test('현역 명단과 본인 결제·지원서 대조 및 탈퇴·만료·환불·계정 회수 차단',async()=>{
  const db=new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create table public.pay_user(bubble_id text primary key);
      create table public.hub_accounts(auth_user_id uuid primary key,pay_user_id text,revoked_at timestamptz);
      create table public.pay_order(bubble_id text primary key,user_id text,modified_at timestamptz,status_payment text,success_at timestamptz,is_delete text,refund_at timestamptz,refund_amount numeric,form_membership_id text,form_renewal_id text);
      create table public.pay_form_membership(bubble_id text,order_id text,user_id text,status_submit text,is_delete text);
      create table public.pay_form_renewal(like public.pay_form_membership);
      insert into public.pay_user values ('member-a'),('member-b');
      insert into public.hub_accounts values ('00000000-0000-4000-8000-000000000001','member-a',null),('00000000-0000-4000-8000-000000000002','member-b',null);
      insert into public.pay_order values ('order-a','member-a',now(),'결제 완료',now(),'아니오',null,null,'form-a',null);
      insert into public.pay_form_membership values ('form-a','order-a','member-a','제출 완료','아니오');`);
    const sql=await readFile('supabase/hub_membership.sql','utf8');
    await db.exec(sql);await db.exec(sql);
    await db.exec(`insert into public.hub_member_roster values ('member-a','10001','order-a',now(),now()+interval '1 day',null);
      set role anon;`);
    await assert.rejects(db.query('select public.hub_current_membership()'));
    await db.exec(`set role authenticated;set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';`);
    const read=async()=>(await db.query('select public.hub_current_membership() as record')).rows[0].record;
    assert.equal(await read(),null);
    await assert.rejects(db.query('select * from public.hub_member_roster'));
    await db.exec(`set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';`);
    assert.equal(decideHubAccess('member-a',await read()).allowed,true);
    assert.equal(decideHubAccess('member-a',await read(),'hub.executive').allowed,false);
    for(const mutation of [
      "update pay_order set refund_amount=1",
      "update pay_order set status_payment='취소/환불'",
      "update pay_order set is_delete='네'",
      "update pay_form_membership set status_submit='작성 중'",
      "update pay_form_membership set user_id='member-b'",
      "update pay_order set user_id='member-b'",
      "update hub_member_roster set revoked_at=now()",
      "update hub_member_roster set checked_at=now()-interval '2 days',valid_until=now()-interval '1 day'",
      "update hub_accounts set revoked_at=now()"
    ]){
      await db.exec('begin;reset role;'+mutation+';set role authenticated;');
      assert.equal(decideHubAccess('member-a',await read()).allowed,false,mutation);
      await db.exec('rollback;');
    }
  } finally {await db.close()}
});
