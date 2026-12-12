import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { PayClient,payLoginSchema } from '../lib/auth/pay-client.ts';
import { sealPaySession,openPaySession,payAuthIdentity } from '../lib/auth/pay-session.ts';

test('Pay 로그인은 서버가 확인한 사용자와만 연결한다',async()=>{
  const calls=[];
  const client=new PayClient('https://pay.bnikorea.com/api/1.1/wf',async(url,options)=>{
    calls.push({url,options});
    return Response.json({status:'success',response:url.endsWith('/hub_login') ? {token:'test-token-1234567890',user_id:'pay-a',expires:86400} : {pay_user_id:'pay-a',name:'테스트'}});
  });
  const result=await client.login({email:'test@example.com',password:'test-only'});
  assert.equal(result.identity.pay_user_id,'pay-a');
  assert.equal(calls[1].options.headers.Authorization,'Bearer test-token-1234567890');
  assert.equal(calls[0].options.cache,'no-store');
  assert.ok(calls.every(call=>call.options.redirect==='manual'));
  assert.equal(payLoginSchema.safeParse({email:'test@example.com',password:'a',pay_user_id:'other'}).success,false);
  assert.throws(()=>new PayClient('https://evil.test'));
});
test('Workers에서 로그인·본인 확인 요청을 독립 함수로 호출하고 주소가 바뀌면 중단한다',async()=>{
  for(const step of [1,2]){
    const calls=[];
    const client=new PayClient('https://pay.bnikorea.com/api/1.1/wf',async function(url,options){
      calls.push({receiver:this,redirect:options.redirect});
      if(calls.length===step)return Response.redirect('https://other.invalid',307);
      return Response.json({status:'success',response:{token:'test-token-1234567890',user_id:'pay-a',expires:86400}});
    });
    await assert.rejects(client.login({email:'test@example.invalid',password:'test-only'}),{code:'connection_unavailable',status:503});
    assert.equal(calls.length,step);
    assert.ok(calls.every(call=>call.receiver===undefined && call.redirect==='manual'));
  }
});
test('잘못된 비밀번호·서로 다른 사용자·잘못된 API 응답은 실패한다',async()=>{
  const credentials={email:'test@example.com',password:'test-only'};
  for(const mode of ['wrong-password','wrong-user','invalid']) {
    const client=new PayClient('https://pay.bnikorea.com/api/1.1/wf',async(url)=>{
      if(mode==='wrong-password')return new Response('private upstream details',{status:401});
      if(mode==='invalid')return Response.json({status:'success',response:{}});
      return Response.json({status:'success',response:url.endsWith('/hub_login')?{token:'test-token-1234567890',user_id:'pay-a',expires:86400}:{pay_user_id:'pay-b',name:'테스트'}});
    });
    await assert.rejects(client.login(credentials),error=>!error.message.includes('private'));
  }
});
test('Pay 토큰은 암호화하며 변조·만료·다른 암호화 키를 거부한다',()=>{
  const secret=randomBytes(32).toString('base64url'),now=Date.now();
  const identity=payAuthIdentity('pay-a');
  const data={payUserId:'pay-a',token:'test-token-1234567890',authUserId:identity.id,expiresAt:now+60000};
  const value=sealPaySession(data,secret);
  assert.deepEqual(openPaySession(value,secret,now),data);
  assert.ok(!Buffer.from(value,'base64url').toString().includes(data.token));
  const altered=Buffer.from(value,'base64url');altered[30]^=1;
  assert.equal(openPaySession(altered.toString('base64url'),secret,now),null);
  assert.equal(openPaySession(value,randomBytes(32).toString('base64url'),now),null);
  assert.equal(openPaySession(value,secret,now+60001),null);
  assert.deepEqual(payAuthIdentity('pay-a'),identity);
  assert.notEqual(payAuthIdentity('pay-b').id,identity.id);
});
