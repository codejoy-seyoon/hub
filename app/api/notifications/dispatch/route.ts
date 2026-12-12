import {scheduleStore} from '@/lib/training/server';
import {deliveryConfig,equal,nextState} from '@/lib/notifications/delivery';
import {webPush,solapi,type Device} from '@/lib/notifications/transport';
import {privateHeaders} from '@/lib/notifications/server';

type Job={job:string;attempt:number;channel:'push'|'sms';notification:string;title:string;body:string;device:string|null;subscription:Device|null;phone:string|null};
const reply=(data:object,status=200)=>Response.json(data,{status,headers:privateHeaders});

// 예약 작업 전용. 사용자 쿠키·요청 본문의 수신자나 메시지로 발송할 수 없다.
export async function POST(request:Request){
  const cfg=deliveryConfig(process.env);
  if(!cfg.enabled||!equal(request.headers.get('authorization')||'','Bearer '+process.env.HUB_DISPATCH_TOKEN))return reply({},404);
  const store=scheduleStore();
  if(!store)return reply({},503);
  const {db}=store;
  const collect=request.headers.get('x-hub-collect')==='1';
  const events=collect?await db.rpc('hub_collect_events'):{error:null,data:0};
  // 원본 수집 장애가 기존 발송까지 중단시키지 않게 한다.
  const {data,error}=await db.rpc('hub_claim',{p_sms:cfg.text,p_push:cfg.push,p_limit:10});
  if(error||!data)return reply({},503);
  const jobs=data as Job[];
  const results=await Promise.allSettled(jobs.map(async row=>{
    const outcome=row.channel==='sms'
      ?row.phone?await solapi(row.phone,'[BNI Korea] '+row.title+'\n'+row.body+'\nhttps://hub.bnikorea.com/orders',cfg.sms):'skipped'
      :row.subscription?await webPush(row.subscription,cfg.vapid,row.notification,row.title,row.body):'skipped';
    const state=nextState(outcome,row.attempt);
    const now=new Date();
    const updated=await db.from('hub_delivery_jobs').update({
      state,updated_at:now.toISOString(),due_at:new Date(now.getTime()+60000*4**(row.attempt-1)).toISOString(),
    }).eq('id',row.job).eq('state','working').eq('tries',row.attempt).select('id').single();
    if(updated.error)throw new Error('update');
    if(outcome==='expired'&&row.device){
      const removed=await db.from('hub_push_devices').delete().eq('id',row.device);
      if(removed.error)throw new Error('detach');
    }
    return state;
  }));
  const failed=results.filter(r=>r.status==='rejected').length;
  const review=results.filter(r=>r.status==='fulfilled'&&['review','rejected'].includes(r.value)).length;
  return reply({created:events.data,processed:jobs.length,failed,review,more:jobs.length===10},
    failed||events.error?503:200);
}
