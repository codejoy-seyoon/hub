import {calendarStaff,scheduleStore,publicSchedule} from '@/lib/training/server';
import {approval,campaignSchema,deliveryConfig,verifyApproval} from '@/lib/notifications/delivery';
import {privateHeaders} from '@/lib/notifications/server';

const reply=(value:object,status=200)=>Response.json(value,{status,headers:privateHeaders});

export async function GET(request:Request){
  const store=scheduleStore();
  if(!store)return reply({},503);
  const staff=await calendarStaff(store);
  if(staff.status!==200)return reply({},staff.status);
  if(new URL(request.url).searchParams.has('history')){
    const history=await store.db.rpc('hub_campaign_history'+deliveryConfig(process.env).suffix);
    return history.error?reply({},503):reply({items:history.data});
  }
  const [chapters,schedule]=await Promise.all([
    store.db.rpc('hub_chapter_choices'+deliveryConfig(process.env).suffix),publicSchedule(store),
  ]);
  if(chapters.error||schedule.unavailable)return reply({},503);
  return reply({chapters:chapters.data.map((c:{label:string})=>c.label).filter(Boolean),
    training:schedule.items.map(i=>({id:i.id,label:i.date+' · '+i.title+' '+(i.start||'')}))});
}

export async function POST(request:Request){
  if(request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'origin'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json')||Number(request.headers.get('content-length'))>8192)return reply({error:'invalid'},400);
  const cfg=deliveryConfig(process.env),store=scheduleStore();
  const key=process.env.HUB_SESSION_KEY;
  if(!store||!key)return reply({error:'unavailable'},503);
  const staff=await calendarStaff(store);
  if(staff.status!==200)return reply({error:'staff_only'},staff.status);
  const parsed=campaignSchema.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return reply({error:'invalid'},400);
  const {group,filter,title,body,path,id,confirmation}=parsed.data;
  const commit=confirmation!==undefined;
  if(commit&&!cfg.push)return reply({error:'preview_only'},403);
  const hash=commit?verifyApproval(key,staff.binding,id,confirmation):null;
  if(commit&&!hash)return reply({error:'expired'},409);
  const {data,error}=await store.db.rpc('hub_campaign'+cfg.suffix,{
    p_actor:staff.id,p_group:group,p_filter:filter,p_title:title,p_body:body,p_path:path,p_id:id,p_confirm:hash,
  });
  if(error||!data)return reply({error:'preview_required'},commit?409:503);
  return reply({recipients:data.recipients,reachable:data.reachable,devices:data.devices,queued:commit,
    confirmation:!commit&&data.recipients&&cfg.push?approval(key,staff.binding,id,data.digest):null});
}
