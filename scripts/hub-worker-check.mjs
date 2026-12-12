import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
import {readTarget} from './hub-targets.mjs';
import {payAuthIdentity} from '../lib/auth/pay-session.ts';

const {config}=readTarget('production');
const origin='https://hub.bnikorea.com';
const payUserId='fixture-member';
const user={...payAuthIdentity(payUserId),app_metadata:{pay_user_id:payUserId},user_metadata:{},aud:'authenticated'};
const seen=new Set();
let active=true;
// 모든 외부 요청은 이 함수 안에서 끝난다. 회원·Pay·Supabase와 통신하지 않는다.
function simulate(request){
  const url=new URL(request.url);
  const path=url.pathname;
  seen.add(path);
  if(url.hostname==='pay.bnikorea.com'){
    if(path==='/api/1.1/wf/hub_login')return Response.json({status:'success',response:{
      token:'local-token-only-12345678',user_id:payUserId,expires:3600}});
    if(path==='/api/1.1/wf/hub_identity'&&request.headers.get('authorization')==='Bearer local-token-only-12345678')
      return Response.json({status:'success',response:{pay_user_id:payUserId,name:'모의회원'}});
  }else{
    if(path==='/rest/v1/pay_user')return Response.json([{bubble_id:payUserId}]);
    if(path==='/rest/v1/hub_accounts')return Response.json([{pay_user_id:payUserId,revoked_at:null}]);
    if(path==='/auth/v1/admin/users/'+user.id||path==='/auth/v1/user')return Response.json(user);
    if(path==='/auth/v1/admin/generate_link')return Response.json({...user,hashed_token:'fixture-hash',action_link:'',verification_type:'magiclink'});
    if(path==='/auth/v1/verify')return Response.json({user,access_token:'fixture.session.token',refresh_token:'fixture-token',
      token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600});
    if(path==='/rest/v1/rpc/hub_production_membership')return Response.json({payUserId,accountStatus:'active',membershipStatus:active?'active':'withdrawn',
      applicationStatus:'submitted',membershipPaymentStatus:'paid',executiveMember:false,revision:1});
    if(path==='/rest/v1/rpc/hub_notification_snapshot')return Response.json(new Date().toISOString());
    if(path==='/rest/v1/hub_notifications'&&url.searchParams.get('pay_user_id')==='eq.'+payUserId)
      return request.method==='HEAD'?new Response(null,{headers:{'content-range':'*/0'}}):Response.json([]);
    if(path==='/auth/v1/logout')return new Response(null,{status:204});
  }
  return new Response(null,{status:503});
}
const env={...config.vars,HUB_SESSION_KEY:randomBytes(32).toString('base64url'),HUB_SUPABASE_SECRET_KEY:'local-fake-only'};
const worker=new Miniflare(convertV4MiniflareOptions({workers:[{
  name:'simulation',modules:true,compatibilityDate:config.compatibility_date,serviceBindings:{HUB:config.name},
  script:`export default {fetch(request,env){
    const headers=new Headers(request.headers);
    headers.set('origin','${origin}');headers.set('host','hub.bnikorea.com');
    const url=new URL(request.url);
    return env.HUB.fetch(new Request('${origin}'+url.pathname+url.search,{method:request.method,body:request.body,headers}));
  }}`
},{
  name:config.name,modules:true,scriptPath:'.wrangler/hub-production-dry/worker.js',
  compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags,
  bindings:env,ratelimits:{HUB_LOGIN_LIMIT:{namespace_id:config.ratelimits[0].namespace_id,simple:config.ratelimits[0].simple}},outboundService:simulate,
}]}));
const jar=new Map();
async function check(path,status,options={}){
  const response=await worker.dispatchFetch('http://localhost'+path,{
    redirect:'manual',...options,headers:{cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...options.headers},
  });
  const body=await response.text();
  for(const cookie of response.headers.getSetCookie()){
    const pair=cookie.split(';')[0],split=pair.indexOf('='),key=pair.slice(0,split),value=pair.slice(split+1);
    if(value)jar.set(key,value);else jar.delete(key);
  }
  assert.equal(response.status,status,path+' 응답 '+response.status+' / 예상 '+status);
  return body;
}
try{
  for(const path of ['/member','/member?auth=trial']){
    const page=await check(path,200);
    assert.ok(page.includes('type="password"')&&page.includes('별도로 로그인')&&!page.includes('개발용 통합 로그인 시험'));
  }
  await check('/api/auth/pay/callback',404);
  await check('/api/auth/pay/start',404,{method:'POST'});
  for(const path of ['/api/notifications','/api/library'])await check(path,401);
  for(const path of ['/api/orders','/api/envcheck','/api/reservations/busy','/api/payments/confirm','/api/lookup'])await check(path,403);
  await check('/api/auth/pay/login',200,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({email:'fixture@example.invalid',password:'local-test-only'})});
  assert.ok(jar.has('__Host-bni-pay-session'));
  const home=await check('/',200);
  assert.ok(home.includes('모의회원')&&home.includes('별도 로그인')&&!home.includes(' · 개발용'),'Hub 로그인과 Pay 별도 로그인 안내');
  for(const path of ['/store','/event','/account/settings','/notifications']){
    const view=await check(path,200);
    assert.ok(view.includes('모의회원'),path+'에서 계정 유지');
  }
  await check('/api/notifications',200);
  const page=await check('/library',200);
  assert.ok(page.includes('모의회원')&&page.includes('내가 공유한 자료'),'자료실에 로그인 유지');
  assert.ok(seen.has('/rest/v1/rpc/hub_production_membership'));
  assert.ok(!seen.has('/rest/v1/rpc/hub_current_membership'));
  active=false;
  await check('/api/library',403);
  await check('/api/auth/logout',200,{method:'POST'});
  assert.ok(!jar.has('__Host-bni-pay-session'));
  await check('/api/library',401);
  console.log('운영 설정 모의 실행 통과 · 외부 연결 차단 · 로그인, 자료실, 자격 회수, 로그아웃, 결제 차단');
} finally {await worker.dispose();}
