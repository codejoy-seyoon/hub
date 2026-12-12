import { z } from 'zod';

export const courseNames = ['온보딩','기본 과정','심화 과정','LTT 과정','DnA 과정','온라인 과정','오프라인 과정'] as const;
export const categories = courseNames.map((name,i) => ({
  name, color:['c-red','c-green','c-purple','c-blue','c-orange','c-mint','c-pink'][i],
}));
export const modes = ['미정','온라인','오프라인','온·오프라인'] as const;

const date = z.string().date('날짜를 확인해 주세요.');
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/,'시간을 확인해 주세요.');
const text = (size:number) => z.string().trim().max(size,'입력 가능한 길이를 초과했습니다.').refine(s=>!s.includes('\0'));
const url = text(1500).refine(value=>{
  if (!value) return true;
  if (!/^https?:\/\/[^\s\\]+$/i.test(value)) return false;
  try {
    const parsed = new URL(value);
    return !parsed.username && !parsed.password && !!parsed.hostname;
  } catch {return false;}
},'연결할 주소는 https:// 또는 http://로 시작해야 합니다.');

export const eventFields = z.object({
  title:z.string().trim().min(1,'일정 제목을 입력해 주세요.').max(120).refine(t=>!t.includes('\0')),
  course:z.enum(courseNames), date, endDate:date, allDay:z.boolean(), start:clock, end:clock,
  url, chapter:text(80), who:text(80), place:text(200), mode:z.enum(modes),
  description:text(10000), price:z.number().int().min(0).max(999999999).nullable(),
  capacity:z.number().int().positive().max(99999).nullable(),
}).strict().superRefine((v,ctx)=>{
  if(v.endDate<v.date || (!v.allDay && v.date===v.endDate && v.start>=v.end))
    ctx.addIssue({code:'custom',path:['endDate'],message:'종료 일시가 시작 일시보다 늦어야 합니다.'});
});
export type EventFields=z.infer<typeof eventFields>;
export type CalendarEvent=EventFields & {id:string;revision:number};
export type CalendarData={items:CalendarEvent[];counts:Record<string,number>|null;unavailable?:boolean};
export const attendees=(data:CalendarData,id:string)=>data.counts?(data.counts[id]??0):null;
export const eventId = z.union([z.string().uuid(),z.string().regex(/^t(?:[1-9]|1[0-5])$/)]);
export const recordSchema = z.object({id:eventId,revision:z.number().int().positive(),content:eventFields.nullable()}).strict();
export type ScheduleRecord=z.infer<typeof recordSchema>;
const current=z.object({id:eventId,revision:z.number().int().nonnegative()}).strict();
export const commands={
  POST:z.object({id:z.string().uuid(),content:eventFields}).strict(),
  PATCH:current.extend({content:eventFields}),
  DELETE:current,
};
export function scheduleTarget(env:NodeJS.ProcessEnv) {
  if (env.BNI_HUB_APP!=='1') return null;
  if (env.HUB_DEPLOYMENT_STAGE==='test') return {events:'hub_training_events_test',staff:'hub_training_staff_test'};
  if (env.HUB_DEPLOYMENT_STAGE==='production') return {events:'hub_training_events',staff:'hub_training_staff'};
  return null;
}
export function blankEvent(date:string,chapter='코리아 본부'):EventFields {
  return {title:'',course:'기본 과정',date,endDate:date,allDay:false,start:'09:00',end:'10:00',url:'',chapter,who:'',place:'',mode:'미정',description:'',price:null,capacity:null};
}
export function eventTime(item:EventFields) {
  return item.allDay?'종일':item.start+' – '+item.end;
}
export function calendarLabel(item:EventFields,count:number|null) {
  const price=item.price===null?'가격 미정':item.price===0?'무료':item.price.toLocaleString('ko-KR')+'원';
  return '['+(item.allDay?'종일':item.start)+'] '+(item.title||'과목명')+'_'+(item.who||'담당 미정')+'_'+price+'_'+(count??'–')+'/'+(item.capacity??'미정');
}
export function onDate(item:EventFields,date:string) {
  return item.date<=date && item.endDate>=date;
}
export function mergeEvents(base:CalendarEvent[],records:ScheduleRecord[]){
  const items=new Map(base.map(item=>[item.id,item]));
  for(const row of records){
    if(row.content) items.set(row.id,{...row.content,id:row.id,revision:row.revision});
    else items.delete(row.id);
  }
  return Array.from(items.values()).sort((a,b)=>a.date.localeCompare(b.date)||Number(b.allDay)-Number(a.allDay)||a.start.localeCompare(b.start));
}
