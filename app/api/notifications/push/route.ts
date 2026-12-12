import {randomBytes} from 'node:crypto';
import {cookies} from 'next/headers';
import {getHubSession,hubCookieOptions} from '@/lib/auth/hub-session-server';
import {calendarStaff,scheduleStore} from '@/lib/training/server';
import {device} from '@/lib/notifications/transport';
import {deliveryConfig,digest} from '@/lib/notifications/delivery';
import {deviceCookie,detachDevice} from '@/lib/notifications/device-server';
import {privateHeaders} from '@/lib/notifications/server';

const reply=(body:object,status=200)=>Response.json(body,{status,headers:privateHeaders});

async function handle(req:Request){
  if(req.method!=='GET'&&req.headers.get('origin')!==new URL(req.url).origin)return reply({error:'origin'},403);
  const store=scheduleStore();
  const cfg=deliveryConfig(process.env);
  if(!store)return reply({error:'unavailable'},503);
  const current=await getHubSession();
  if(!current)return reply({error:'login'},401);
  const user=current.session.payUserId;
  const jar=await cookies();
  const existing=jar.get(deviceCookie)?.value;
  if(req.method==='DELETE'){
    await detachDevice();
    return reply({subscribed:false});
  }
  if(req.method==='GET'){
    const staff=await calendarStaff(store);
    const {data,error}=await store.db.from('hub_push_devices'+cfg.suffix).select('id,endpoint_hash')
      .eq('pay_user_id',user).eq('browser_hash',existing?digest(existing):'').maybeSingle();
    let trial=false,retry=false;
    let phoneTrial:string|null=null;
    if(cfg.test&&cfg.ready&&!error&&staff.status===200&&staff.master&&process.env.HUB_TEST_PUSH_RECIPIENT){
      const [member,used]=await Promise.all([
        store.db.from('pay_user').select('email').eq('bubble_id',user).single(),
        store.db.from('hub_campaigns_test').select('id,author,signature').eq('segment','self-test').limit(1),
      ]);
      const allowed=!!member.data?.email&&digest(member.data.email.trim().toLowerCase())===process.env.HUB_TEST_PUSH_RECIPIENT;
      trial=allowed&&used.data?.length===0;
      const prior=used.data?.[0];
      if(allowed&&data?.id&&existing&&prior?.author===user){
        const browser=digest(existing);
        if(prior.signature===browser){
          const pending=await store.db.from('hub_delivery_jobs_test').select('id,hub_notifications!inner(event_id)')
            .eq('device_id',data.id).eq('channel','push').eq('tries',1).eq('state','retry')
            .eq('hub_notifications.event_id','test:push:131').maybeSingle();
          retry=!!pending.data;
        }
        const grant=await store.db.from('hub_campaigns_test').select('id').eq('author',user)
          .eq('segment','device-test').eq('signature',data.id+':'+browser).eq('recipients',0)
          .gte('created_at',new Date(Date.now()-15*60_000).toISOString()).maybeSingle();
        trial=!!grant.data;
        const phone=await store.db.from('hub_campaigns_test').select('id').eq('author',user)
          .eq('segment','phone-test').like('signature',data.id+':'+browser+':%').eq('recipients',0)
          .gte('created_at',new Date(Date.now()-15*60_000).toISOString()).maybeSingle();
        phoneTrial=phone.data?.id??null;
      }
    }
    return reply({trial:trial||retry,retry,phoneTrial,
      publicKey:!error&&cfg.ready?cfg.vapid.publicKey:null,
      canSend:cfg.push,staff:staff.status===200,configured:!error,endpointHash:data?.endpoint_hash??null,
    });
  }
  if(!cfg.ready)return reply({error:'unavailable'},503);
  if(!req.headers.get('content-type')?.startsWith('application/json')||Number(req.headers.get('content-length'))>4096)return reply({error:'invalid'},400);
  const parsed=device.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return reply({error:'invalid'},400);
  const token=existing||randomBytes(32).toString('base64url');
  const {error}=await store.db.rpc('hub_register_push'+cfg.suffix,{
    p_user:user,p_browser:digest(token),p_endpoint:digest(parsed.data.endpoint),p_subscription:parsed.data,
  });
  if(error)return error.message.includes('renew subscription')?reply({error:'renew'},409):reply({error:'save'},503);
  jar.set(deviceCookie,token,{...hubCookieOptions,maxAge:60*60*24*365});
  return reply({subscribed:true});
}
async function endpoint(request:Request){
  try{return await handle(request);}catch{return reply({error:'unavailable'},503);}
}
export {endpoint as GET,endpoint as POST,endpoint as DELETE};
