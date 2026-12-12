import 'server-only';
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getHubSession } from '@/lib/auth/hub-session-server';
import { TRAININGS } from '@/lib/data/trainings';
import { recordSchema, scheduleTarget, blankEvent, mergeEvents, courseNames, type CalendarEvent, type CalendarData, type ScheduleRecord } from './calendar';

export function scheduleStore() {
  const target=scheduleTarget(process.env);
  const key=process.env.HUB_SUPABASE_SECRET_KEY;
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!target||!key||!url) return null;
  const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{
    fetch:(input,init)=>fetch(input,{...init,cache:'no-store'}),
  }});
  return {...target,db};
}

export async function calendarStaff(store:NonNullable<ReturnType<typeof scheduleStore>>) {
  const account=await getHubSession();
  if(!account) return {status:401} as const;
  const id=account.session.payUserId;
  const {data,error}=await store.db.from(store.staff).select('pay_user_id,revoked_at,is_master')
    .eq('pay_user_id',id).is('revoked_at',null).maybeSingle();
  if(error) return {status:503} as const;
  if(data?.pay_user_id!==id||data.revoked_at!==null) return {status:403} as const;
  const binding=createHmac('sha256',process.env.HUB_SESSION_KEY!)
    .update(JSON.stringify(['training',store.staff,id,account.session.authUserId])).digest('hex');
  return {status:200,id,binding,master:data.is_master===true} as const;
}

async function readRecords(store:NonNullable<ReturnType<typeof scheduleStore>>) {
  const records:ScheduleRecord[]=[];
  for(;;){
    const query=store.db.from(store.events).select('id,revision,content').order('id').limit(200);
    if(records.length)query.gt('id',records[records.length-1].id);
    const {data,error}=await query;
    if(error||!data)throw new Error('일정 조회 실패');
    if(!data.length) break;
    records.push(...recordSchema.array().parse(data));
    if(data.length<200) break;
  }
  return records;
}

// 한 주문에 한 명인 현재 Hub 교육 상품. 연락처·결제액은 조회하지 않는다.
async function readEnrollmentCounts(store:NonNullable<ReturnType<typeof scheduleStore>>,items:CalendarEvent[]) {
  const counts:Record<string,number>={};
  const seen=new Set<string>();
  for(let i=0;i<items.length;i+=80){
    const group=items.slice(i,i+80);
    const ids=group.map(t=>t.id);
    let after='';
    for(;;){
      const query=store.db.schema('store').from('enrollments')
        .select('id,training_id,order_id,orders(domain,status)').eq('status','enrolled')
        .in('training_id',ids).order('id').limit(250);
      if(after)query.gt('id',after);
      const {data,error}=await query;
      if(error||!data)return null;
      for(const row of data){
        const order=Array.isArray(row.orders)?row.orders[0]:row.orders;
        if(!ids.includes(row.training_id))continue;
        if(!row.order_id&&group.find(t=>t.id===row.training_id)?.price!==0)continue;
        if(row.order_id&&(order?.domain!=='training'||order.status!=='paid'))continue;
        const key=row.training_id+':'+(row.order_id||row.id);
        if(seen.has(key))continue;
        seen.add(key);
        counts[row.training_id]=(counts[row.training_id]??0)+1;
      }
      if(data.length<250)break;
      after=data[data.length-1].id;
    }
  }
  return counts;
}

// 기존 예시 강좌와 직원이 등록한 일정 모두 동일한 표시·편집 경로를 쓴다.
const base=TRAININGS.map(t=>{
  const [start,end]=t.time.split(' – ');
  const group=[['t3','t10'],['t2','t6','t14'],['t9'],['t5'],['t13'],['t1','t4','t7','t12','t15'],['t8','t11']].findIndex(ids=>ids.includes(t.id));
  return {...blankEvent(t.date,t.chapter),title:t.title,who:t.who,id:t.id,revision:0,
    start,end,course:courseNames[group]??'기본',price:t.price,capacity:t.capacity};
});

export async function publicSchedule():Promise<CalendarData>{
  const store=scheduleStore();
  if(!store)return {items:base,counts:null};
  try {
    const items=mergeEvents(base,await readRecords(store));
    const counts=await readEnrollmentCounts(store,items).catch(()=>null);
    return {items,counts};
  }catch{return {items:[],counts:null,unavailable:true};}
}

export async function readCalendar(){
  const store=scheduleStore();
  const [initial,staff]=await Promise.all([publicSchedule(),store?calendarStaff(store).catch(()=>null):null]);
  const binding=!initial.unavailable&&staff?.status===200?staff.binding:undefined;
  return {initial,binding};
}
