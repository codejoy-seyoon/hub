import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createECDH,randomBytes,randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {device,webPush,solapi,mobileNumber} from '../lib/notifications/transport.ts';
import {deliveryConfig,approval,verifyApproval,digest,nextState,campaignSchema} from '../lib/notifications/delivery.ts';
import {productionSchema} from './hub-delivery-schema.mjs';
import cron from './hub-delivery-cron.mjs';

function keys(){
  const ec=createECDH('prime256v1');
  ec.generateKeys();
  return {subject:'mailto:test@example.invalid',publicKey:ec.getPublicKey().toString('base64url'),privateKey:Buffer.from(ec.getPrivateKey().toString('hex').padStart(64,'0'),'hex').toString('base64url')};
}
const subscription=()=>({endpoint:'https://fcm.googleapis.com/fcm/send/'+randomUUID(),expirationTime:null,
  keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys().publicKey}});
test('기기 주소 검증, 암호화된 웹 푸시, 만료와 재시도 처리',async()=>{
  const target=subscription(),vapid=keys(),id=randomUUID();
  assert.ok(device.safeParse(target).success);
  for(const endpoint of ['https://127.0.0.1/push','http://fcm.googleapis.com/fcm/send/x','https://fcm.googleapis.com.example.org/fcm/send/x','https://fcm.googleapis.com/other']){
    assert.ok(!device.safeParse({...target,endpoint}).success);
  }
  let packet;
  const send=async(url,options)=>{packet={url,...options};return new Response(null,{status:201});};
  assert.equal(await webPush(target,vapid,id,'수신 확인','비공개',send),'accepted');
  assert.equal(packet.url,target.endpoint);
  assert.equal(packet.headers['content-encoding'],'aes128gcm');
  assert.ok(packet.headers.authorization.startsWith('vapid t='));
  assert.ok(!Buffer.from(packet.body).includes('비공개'));
  assert.equal(packet.redirect,'manual');
  for(const [code,result] of [[307,'rejected'],[410,'expired'],[404,'expired'],[401,'rejected'],[503,'retry'],[429,'retry']]){
    assert.equal(await webPush(target,vapid,id,'제목','내용',async()=>new Response(null,{status:code})),result);
  }
  assert.equal(nextState('retry',4),'review');
});
test('솔라피는 모의 수신처만 사용하고 응답이 불확실하면 추가 발송을 멈춘다',async()=>{
  const config={key:'test',secret:'fake',from:'0200000000'};
  assert.equal(mobileNumber('+82 10-0000-0000'),'01000000000');
  let count=0;
  const fake=async(_url,req)=>{
    assert.equal(req.redirect,'manual');
    assert.match(req.headers.Authorization,/^HMAC-SHA256 /);
    assert.equal(JSON.parse(req.body).messages[0].to,'01000000000');
    count++;
    return Response.json({groupInfo:{groupId:'fake'},failedMessageList:[]});
  };
  assert.equal(await solapi('01000000000','안내',config,fake),'accepted');
  assert.equal(await solapi('invalid','안내',config,fake),'rejected');
  assert.equal(await solapi('01000000000','안내',{},fake),'disabled');
  assert.equal(count,1);
  assert.equal(await solapi('01000000000','안내',config,async()=>{throw Error();}),'review');
  assert.equal(await solapi('01000000000','안내',config,async()=>Response.json({failedMessageList:[{}]})),'rejected');
});
test('테스트와 비활성 환경은 실발송 불가, 관리자 확인은 작성자·대상·유효시간에 귀속',()=>{
  const pair=keys();
  const env={BNI_HUB_APP:'1',HUB_DELIVERY_ENABLED:'1',HUB_DISPATCH_TOKEN:'x'.repeat(40),HUB_SMS_ENABLED:'1',
    HUB_SMS_KEY:'x',HUB_SMS_FROM:'x',HUB_SMS_SECRET:'x',HUB_PUSH_SUBJECT:pair.subject,HUB_PUSH_PUBLIC_KEY:pair.publicKey,HUB_PUSH_PRIVATE_KEY:pair.privateKey};
  for(const stage of ['test',undefined,'preview']){
    const cfg=deliveryConfig({...env,HUB_DEPLOYMENT_STAGE:stage});
    assert.ok(!cfg.enabled&&!cfg.text&&!cfg.push);
  }
  const cfg=deliveryConfig({...env,HUB_DEPLOYMENT_STAGE:'production'});
  assert.ok(cfg.enabled&&cfg.push&&cfg.text);
  const id=randomUUID(),hash=digest('test'),token=approval('secret','a',id,hash);
  assert.equal(verifyApproval('secret','a',id,token),hash);
  assert.equal(verifyApproval('secret','b',id,token),null);
  assert.equal(verifyApproval('secret','a',randomUUID(),token),null);
  assert.equal(verifyApproval('secret','a',id,approval('secret','a',id,hash,Date.now()-1)),null);
  assert.ok(!campaignSchema.safeParse({id,title:'a',body:'b',group:'person',filter:'',path:'//example.com'}).success);
});
test('예약 작업은 한 번 수집한 뒤 나머지 대기열만 반복 처리',async()=>{
  const calls=[];
  await cron.scheduled(null,{HUB_DISPATCH_TOKEN:'x'.repeat(40),HUB:{fetch:async(url,req)=>{
    assert.equal(req.redirect,'manual');
    calls.push(req.headers['x-hub-collect']);return Response.json({more:calls.length<3,review:0});
  }}});
  assert.deepEqual(calls,['1','0','0']);
});

test('알림 저장·수집·발송 대기열·권한을 가상 회원과 주문으로 검증',async()=>{
  const db=new PGlite();
  const read=async path=>readFile(new URL('../supabase/'+path,import.meta.url),'utf8');
  const rows=async(sql,args=[])=>(await db.query(sql,args)).rows;
  const one=async(sql,args=[])=>Object.values((await rows(sql,args))[0])[0];
  const a=randomUUID(),b=randomUUID(),course=randomUUID(),space=randomUUID();
  try{
    await db.exec("create schema auth; create schema store; create role anon; create role authenticated; create role service_role bypassrls; create function auth.uid() returns uuid language sql as $$select null::uuid$$;"+
    "create table auth.users(id uuid primary key); create table public.pay_user(bubble_id text primary key,chapter text);"+
    "create table public.pay_order(bubble_id text,user_id text,status_payment text,success_at timestamptz,is_delete text,refund_at timestamptz,refund_amount numeric);"+
    "create table store.orders(id uuid primary key,user_id uuid,domain text,status text,customer_phone text,paid_at timestamptz);"+
    "create table store.reservations(order_id uuid,status text,created_at timestamptz default now());"+
    "create table store.enrollments(order_id uuid,training_id text,status text);"+
    "create table hub_training_staff_test(pay_user_id text primary key,revoked_at timestamptz); create table hub_training_staff(like hub_training_staff_test);"+
    "insert into pay_user values('a','서울'),('b','서울'),('unlinked','서울');insert into hub_training_staff_test values ('a');"+
    "insert into auth.users values ('"+a+"'),('"+b+"');");
    await db.exec(await read('hub_notifications.sql'));
    await db.exec("insert into hub_accounts(auth_user_id,pay_user_id) values('"+a+"','a'),('"+b+"','b');");
    for(const sql of [await read('hub_delivery_test.sql'),await productionSchema()]){
      await db.exec(sql);await db.exec(sql);
    }
    assert.equal(await one("select has_table_privilege('authenticated','public.hub_push_devices_test','select')"),false);
    assert.equal(await one("select has_function_privilege('anon','hub_claim_test(boolean,boolean,int)','execute')"),false);
    const register=async (suffix,user,browser,endpoint)=>one('select hub_register_push'+suffix+'($1,$2,$3,$4)',[user,browser,endpoint,subscription()]);
    const d=await register('_test','a','browser1','ep1');
    await register('_test','a','browser2','ep2');
    await assert.rejects(register('_test','b','browser3','ep1'),/renew subscription/);
    const campaign=(actor,kind,filter,id,confirm=null,title='제목')=>one("select hub_campaign_test($1,$2,$3,$4,'내용','/orders',$5,$6)",[actor,kind,filter,title,id,confirm]);
    const cid=randomUUID();
    await assert.rejects(campaign('b','all','',cid),/staff only/);
    const preview=await campaign('a','all','',cid);
    assert.equal(preview.recipients,2);
    assert.equal(preview.devices,2);
    assert.equal(preview.reachable,1);
    assert.equal((await campaign('a','chapter','서울',cid)).recipients,2);
    assert.equal((await campaign('a','person','a',cid)).recipients,1);
    assert.equal((await campaign('a','training','T',cid)).recipients,0);
    assert.equal(await one('select count(*)::int from hub_notifications'),0);
    await assert.rejects(campaign('a','all','',cid,preview.digest,'다른 제목'),/audience changed/);
    for(let i=0;i<2;i++)await campaign('a','all','',cid,preview.digest);
    assert.equal(await one('select count(*)::int from hub_notifications'),2);
    assert.equal(await one('select count(*)::int from hub_delivery_jobs_test'),2);
    assert.notEqual(await register('_test','b','browser1','ep1'),d);
    assert.equal((await rows('select * from hub_claim_test(true,true)')).length,1);
    assert.equal((await rows('select * from hub_claim_test(true,true)')).length,0);
    assert.equal(await one("select count(*)::int from hub_delivery_jobs_test where state='skipped'"),1);
    await register('','a','browser3','ep3');
    await db.exec("insert into pay_order values('old','a','결제 완료',now()-interval '1 hour','아니오',null,0);");
    assert.equal(await one('select hub_collect_events()'),0);
    await db.exec("insert into pay_order values('paid','a','결제 완료',now(),'아니오',null,0),('refunded','a','결제 완료',now(),'아니오',now(),1),('unused','unlinked','결제 완료',now(),'아니오',null,0);"+
      "insert into store.orders values ('"+course+"','"+a+"','training','paid','01000000000',now()),('"+space+"','"+a+"','reservation','paid','01000000000',now()),(gen_random_uuid(),'"+b+"','store','pending_payment','',null);"+
      "insert into store.enrollments values ('"+course+"','T','enrolled');");
    assert.equal((await campaign('a','training','T',randomUUID())).recipients,1);
    assert.equal(await one('select hub_collect_events()'),2);
    await db.exec("insert into store.reservations(order_id,status) values ('"+space+"','confirmed');");
    assert.equal(await one('select hub_collect_events()'),1);
    assert.equal(await one('select hub_collect_events()'),0);
    assert.equal((await rows('select * from hub_claim(false,true)')).length,3);
    assert.equal((await rows("select * from hub_claim(true,false) where phone='01000000000'")).length,2);
    assert.equal(await one("select count(*)::int from hub_delivery_jobs j join hub_notifications n on j.notification_id=n.id where n.source='pay' and j.channel='sms'"),0);
    await db.exec("update hub_delivery_jobs set updated_at=now()-interval '5 minutes'; update hub_accounts set revoked_at=now() where pay_user_id='a';");
    assert.equal((await rows('select * from hub_claim(true,true)')).length,0);
    assert.equal(await one("select count(*)::int from hub_delivery_jobs where state='review'"),2);
    assert.equal(await one("select count(*)::int from hub_delivery_jobs where state='skipped'"),3);
    await db.exec("alter table hub_training_staff_test add column is_master boolean default true;alter table pay_user add column email text;update pay_user set email='a@example.invalid' where bubble_id='a'; update hub_accounts set revoked_at=null;");
    await db.exec(await read('hub_delivery_trial.sql'));
    const trial=(user,browser,hash)=>one('select hub_trial_push_test($1,$2,$3)',[user,browser,hash]);
    const match=digest('a@example.invalid');
    await assert.rejects(trial('a','browser1',match),/invalid target/);
    await assert.rejects(trial('a','browser2',digest('wrong')),/invalid target/);
    const original=await trial('a','browser2',match);
    assert.ok(original.job);
    assert.equal(await trial('a','browser2',match),null);
    await rows("update hub_delivery_jobs_test set state='review' where id=$1",[original.job]);
    assert.equal(await trial('a','browser2',match),null);
    await rows("update hub_delivery_jobs_test set state='retry' where id=$1",[original.job]);
    await register('_test','a','second','new-endpoint');
    assert.equal(await trial('a','second',match),null);
    const retry=await trial('a','browser2',match);
    assert.equal(retry.attempt,2);
    assert.equal(retry.notification,original.notification);
    assert.equal(retry.job,original.job);
    assert.equal(await trial('a','browser2',match),null);
    await rows("update hub_delivery_jobs_test set state='retry' where id=$1",[original.job]);
    assert.equal(await trial('a','browser2',match),null);
    assert.equal(await one("select count(*)::int from hub_notifications where event_id='test:push:131'"),1);
    assert.equal((await rows('select * from hub_campaign_history_test()')).length,2);
    await rows("update hub_delivery_jobs_test set state='accepted' where id=$1",[original.job]);
    assert.equal(await trial('a','browser2',match),null);
    const checkId=randomUUID();
    await rows("insert into hub_campaigns_test select $1,'a','device-test',id::text||':'||browser_hash,0,now()-interval '16 minutes' from hub_push_devices_test where browser_hash='browser2'",[checkId]);
    assert.equal(await trial('a','browser2',match),null);
    await rows("update hub_campaigns_test set created_at=now() where id=$1",[checkId]);
    assert.equal(await trial('a','second',match),null);
    const check=await trial('a','browser2',match);
    assert.notEqual(check.notification,original.notification);
    assert.equal(await trial('a','browser2',match),null);
    assert.equal(await one("select state from hub_delivery_jobs_test where id=$1",[original.job]),'accepted');
    assert.equal(await one("select devices::int from hub_campaign_history_test() where id=$1",[checkId]),1);
    assert.equal(await one("select count(*)::int from hub_delivery_jobs_test where notification_id=$1 and channel='sms'",[check.notification]),0);
    const renewedId=randomUUID();
    await register('_test','a','renewed','renewed-endpoint');
    await rows("insert into hub_campaigns_test select $1,'a','device-test',id::text||':'||browser_hash,0,now() from hub_push_devices_test where browser_hash='renewed'",[renewedId]);
    assert.equal(await trial('a','renewed',match),null);
    await rows("delete from hub_push_devices_test where browser_hash='browser2'");
    assert.equal(await trial('a','renewed',match),null);
    await rows("delete from hub_push_devices_test where pay_user_id='a' and browser_hash<>'renewed'");
    const renewed=await trial('a','renewed',match);
    assert.ok(renewed.job);
    assert.equal(await trial('a','renewed',match),null);
    assert.equal(await one("select state from hub_delivery_jobs_test where id=$1",[original.job]),'accepted');
    await register('_test','a','second','new-endpoint');
    await db.exec(await read('hub_delivery_phone.sql'));
    const grant=randomUUID();
    const phoneTrial=(user='a',browser='renewed',hash=match,id=grant)=>one('select hub_trial_phone_push_test($1,$2,$3,$4)',[user,browser,hash,id]);
    assert.equal(await one("select has_function_privilege('authenticated','hub_trial_phone_push_test(text,text,text,uuid)','execute')"),false);
    assert.equal(await phoneTrial(),null);
    await rows("insert into hub_campaigns_test select $1,'a','phone-test',pc.id::text||':'||pc.browser_hash||':'||phone.id::text||':'||phone.browser_hash,0,now()-interval '16 minutes' from hub_push_devices_test pc,hub_push_devices_test phone where pc.browser_hash='renewed' and phone.browser_hash='second'",[grant]);
    assert.equal(await phoneTrial(),null);
    await rows("update hub_campaigns_test set created_at=now() where id=$1",[grant]);
    assert.equal(await phoneTrial('b'),null);
    assert.equal(await phoneTrial('a','second'),null);
    assert.equal(await phoneTrial('a','renewed',digest('wrong')),null);
    assert.equal(await phoneTrial('a','renewed',match,renewedId),null);
    const mobile=await phoneTrial();
    assert.ok(mobile.job);
    assert.equal(await phoneTrial(),null);
    assert.deepEqual(await rows("select j.channel,d.browser_hash,j.tries from hub_delivery_jobs_test j left join hub_push_devices_test d on d.id=j.device_id where j.notification_id=$1",[mobile.notification]),[{channel:'push',browser_hash:'second',tries:1}]);
    assert.equal((await campaign('a','person','A@example.invalid',randomUUID())).recipients,1);
    await db.exec("create temporary table members as select gen_random_uuid() as uid, 'pay-'||i as name from generate_series(1,2998) i;"+
      "insert into pay_user(bubble_id) select name from members;insert into auth.users select uid from members;"+
      "insert into hub_accounts(auth_user_id,pay_user_id) select uid,name from members;"+
      "insert into hub_push_devices_test(pay_user_id,browser_hash,endpoint_hash,subscription) select name,name,name,'{}' from members;");
    const bulk=randomUUID(),scope=await campaign('a','all','',bulk);
    assert.deepEqual([scope.recipients,scope.reachable,scope.devices],[3000,3000,3001]);
    for(let i=0;i<2;i++)await campaign('a','all','',bulk,scope.digest);
    const count=(await rows('select * from hub_campaign_history_test() where id=$1',[bulk]))[0];
    assert.deepEqual([count.recipients,Number(count.devices),Number(count.waiting)],[3000,3001,3001]);
    console.log('가상 회원 3,000명 · 기기 3,001대 · 동일 요청 재시도 시 추가 생성 0건');
  }finally{await db.close();}
});
