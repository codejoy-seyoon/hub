import {cookies} from 'next/headers';
import {calendarStaff,scheduleStore} from '@/lib/training/server';
import {privateHeaders} from '@/lib/notifications/server';
import {deviceCookie} from '@/lib/notifications/device-server';
import {deliveryConfig,digest} from '@/lib/notifications/delivery';
import {webPush} from '@/lib/notifications/transport';

const reply=(status:number,result:string)=>Response.json({result},{status,headers:privateHeaders});
export async function POST(req:Request){
  const cfg=deliveryConfig(process.env);
  const target=process.env.HUB_TEST_PUSH_RECIPIENT;
  if(!cfg.test||!cfg.ready||!target||new URL(req.url).hostname!=='bni-hub-test.hq-a48.workers.dev')return reply(404,'disabled');
  const mode=req.headers.get('x-hub-test');
  const grant=req.headers.get('x-hub-test-grant');
  if(req.headers.get('origin')!==new URL(req.url).origin||(mode!=='self'&&mode!=='phone'))return reply(403,'origin');
  if(mode==='phone'&&!grant)return reply(403,'restricted');
  const store=scheduleStore();
  if(!store)return reply(503,'disabled');
  const staff=await calendarStaff(store);
  const token=(await cookies()).get(deviceCookie)?.value;
  if(staff.status!==200||!staff.master||!token)return reply(403,'restricted');
  const {data,error}=await store.db.rpc(mode==='phone'?'hub_trial_phone_push_test':'hub_trial_push_test',{
    p_actor:staff.id,p_browser:digest(token),p_email_hash:target,
    ...(mode==='phone'?{p_grant:grant}:{}),
  });
  if(error)return reply(403,'restricted');
  if(!data)return reply(409,'done');
  const result=await webPush(data.subscription,cfg.vapid,data.notification,'BNI Hub 테스트 알림','이 기기의 푸시 수신을 확인하기 위한 테스트입니다.');
  const saved=await store.db.from('hub_delivery_jobs_test').update({
    state:result==='retry'||result==='disabled'?'review':result,updated_at:new Date().toISOString(),
  }).eq('id',data.job).eq('state','working').eq('tries',data.attempt??1).select('id').single();
  if(saved.error)return reply(503,'review');
  return Response.json({result,notificationId:data.notification},{headers:privateHeaders});
}
