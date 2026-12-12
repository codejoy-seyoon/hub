import { z } from 'zod';

export const courseNames = ['필수','기본','심화','리더','워크샵','포럼','특강','이달의 트레이닝'] as const;
export function programListUrl(course?:string|null){
  const selected=courseNames.find(name=>name===course);
  return '/training/programs'+(selected?'?course='+encodeURIComponent(selected):'');
}
export const categories = courseNames.map((name,i) => ({
  name, color:['c-red','c-green','c-yellow','c-orange','c-sky','c-purple','c-pink','c-blue'][i],
}));
export const modes = ['미정','온라인','오프라인','온·오프라인'] as const;

const date = z.string().date('날짜를 확인해 주세요.');
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/,'시간을 확인해 주세요.');
const text = (size:number) => z.string().trim().max(size,'입력 가능한 길이를 초과했습니다.').refine(s=>!s.includes('\0'));
export function completeUrl(raw:string){
  const value=raw.trim();
  if(!value||/^https?:\/\//i.test(value))return value;
  if(!/^(?:\/\/)?[^:/?#\s\\@]+\.[^:/?#\s\\@]+(?::\d+)?(?:[/?#]|$)/.test(value))return value;
  return 'https://'+value.replace(/^\/\//,'');
}
export const relatedLink=text(1500).transform(completeUrl).refine(value=>{
  if(!value)return true;
  if(value.length>1500||!/^https?:\/\/[^/\s\\][^\s\\]*$/i.test(value))return false;
  try{
    const parsed=new URL(value);
    return !parsed.username&&!parsed.password&&parsed.hostname.includes('.')&&
      parsed.hostname.split('.').every(label=>/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label));
  }catch{return false;}
},'주소를 확인해 주세요. 예) hub.bnikorea.com');

export const outline=['교육 대상','교육 내용','교육 점수','신청 마감','준비 사항','교육 장소 찾아오는 길','문의처'].map((s,i)=>'['+(i+1)+'] '+s);

// 허용한 문단, 글자 서식, 웹 링크만 다시 만든다. 원본 HTML이나 임의 속성은 저장하지 않는다.
type Attrs=Record<string,unknown>;
type Mark={type:string;attrs?:Attrs};
export type RichNode={type:string;attrs?:Attrs;marks?:Mark[];text?:string;content?:RichNode[]};
function sanitizeMark(mark:Mark):Mark{
  if(['bold','italic','underline','strike'].includes(mark.type))return {type:mark.type};
  if(mark.type==='textStyle'){
    const color=mark.attrs?.color;
    return {type:'textStyle',attrs:typeof color==='string'&&/^(#[a-f0-9]{3,8}|rgb\(\d{1,3}, ?\d{1,3}, ?\d{1,3}\))$/i.test(color)?{color}:{}};
  }
  if(mark.type==='link'){
    const href=relatedLink.parse(mark.attrs?.href);
    if(href)return {type:'link',attrs:{href}};
  }
  throw new Error('지원하지 않는 서식입니다.');
}
const blocks=['paragraph','bulletList','orderedList','table'];
const children:Record<string,string[]>={
  doc:blocks,paragraph:['text','hardBreak'],bulletList:['listItem'],orderedList:['listItem'],listItem:blocks,
  table:['tableRow'],tableRow:['tableCell','tableHeader'],tableCell:blocks,tableHeader:blocks,
};
function cleanNode(n:RichNode,depth=0):RichNode{
  if(depth>14||!n||typeof n.type!=='string'||(!depth&&n.type!=='doc'))throw new Error();
  const node:RichNode={type:n.type};
  if(n.type==='text'){
    if(!n.text||typeof n.text!=='string'||n.text.includes('\0'))throw new Error();
    node.text=n.text;
    if(n.marks?.length)node.marks=n.marks.map(sanitizeMark);
  }else if(n.type!=='hardBreak'){
    const kinds=children[n.type];
    if(!Array.isArray(kinds)||(n.type!=='paragraph'&&!n.content?.length))throw new Error();
    if(n.content?.length)node.content=n.content.map(child=>{
      if(!kinds.includes(child.type))throw new Error();
      return cleanNode(child,depth+1);
    });
    const align=n.attrs?.textAlign;
    if(n.type==='paragraph'&&typeof align==='string'&&['left','center','right'].includes(align))node.attrs={textAlign:align};
  }
  return node;
}
export const richText=z.string().max(60000,'안내문의 길이를 줄여 주세요.').transform((s,ctx)=>{
  try{return JSON.stringify(cleanNode(JSON.parse(s)));}
  catch{ctx.addIssue({code:'custom',message:'교육 안내의 서식과 링크를 확인해 주세요.'});return z.NEVER;}
});

export const imageTypes=['image/jpeg','image/png','image/webp','image/gif'] as const;
export const documentTypes=['pdf','doc','docx','ppt','pptx','xls','xlsx','hwp','hwpx','txt','csv','zip'];
export const maxBytes=20*1024*1024;
export const attachment=z.object({
  id:z.string().uuid(),name:z.string().min(1).max(180).regex(/^[^/\\\x00-\x1f\x7f]+$/),
  size:z.number().int().positive().max(maxBytes),image:z.enum(imageTypes).nullable(),
}).strict();
export type Attachment=z.infer<typeof attachment>;
export const attachments=z.array(attachment).max(5).refine(list=>new Set(list.map(a=>a.id)).size===list.length&&
  list.reduce((n,a)=>n+a.size,0)<=maxBytes,'첨부는 총 5개, 합계 20MB까지 가능합니다.');
export const attachmentUrl=(event:string,id:string,draft=false)=>
  '/api/training/schedule/file?event='+event+'&file='+id+(draft?'&draft=1':'');
export function fileIssue(name:string,size:number,image:boolean){
  if(!size||size>maxBytes||name.length>180||/[/\\\x00-\x1f\x7f]/.test(name))return '첨부파일의 이름이나 크기를 확인해 주세요.';
  const ext=name.split('.').pop()?.toLowerCase()??'';
  if(!name.includes('.')||!(image?['png','jpg','jpeg','webp','gif']:documentTypes).includes(ext))
    return image?'JPG, PNG, WEBP, GIF 이미지를 선택해 주세요.':'문서, PDF, 한글, 오피스, TXT, CSV, ZIP 파일을 선택해 주세요.';
}
export function imageMime(bytes:Uint8Array):Attachment['image']{
  const match=(...signature:number[])=>signature.every((n,i)=>bytes[i]===n);
  if(match(255,216,255))return 'image/jpeg';
  if(match(137,80,78,71,13,10,26,10))return 'image/png';
  const first=String.fromCharCode(...bytes.subarray(0,12));
  if(/^GIF8[79]a/.test(first))return 'image/gif';
  if(first.startsWith('RIFF')&&first.slice(8)==='WEBP')return 'image/webp';
  return null;
}
// 이전 시험 일정은 읽을 때만 과정 이름을 변환한다.
const legacy:Record<string,typeof courseNames[number]>={'온보딩':'필수','기본 과정':'기본','심화 과정':'심화',
  'LTT 과정':'리더','DnA 과정':'리더','온라인 과정':'기본','오프라인 과정':'기본'};
const fields=z.object({
  title:text(120),course:z.preprocess(v=>typeof v==='string'&&Object.hasOwn(legacy,v)?legacy[v]:v,z.enum(courseNames)),
  date:z.union([date,z.literal('')]),endDate:z.union([date,z.literal('')]),allDay:z.boolean(),start:clock,end:clock,
  url:text(1500),chapter:text(80),who:text(80),place:text(200),mode:z.enum(modes),
  description:text(10000),rich:richText.optional(),price:z.number().int().min(0).max(999999999).nullable(),
  capacity:z.number().int().min(0,'정원은 0명 이상으로 입력해 주세요.').max(99999).nullable(),
  attachments:attachments.optional(),
  deadline:z.string().refine(t=>t.length===16&&t[10]==='T'&&date.safeParse(t.slice(0,10)).success&&clock.safeParse(t.slice(11)).success,
    '신청 마감 일시를 확인해 주세요.').optional(),
}).strict();
export const eventFields=fields.extend({
  date,endDate:date,url:relatedLink,title:text(120).refine(t=>!!t,'과목명을 입력해 주세요.'),
}).superRefine((v,ctx)=>{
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
export const draftRef=z.object({id:z.string().uuid(),revision:z.number().int().positive()}).strict();
export const draftContent=fields.extend({target:current.optional()});
export const draftSchema=draftRef.extend({content:draftContent});
export type Draft=z.infer<typeof draftSchema>;
export const draftCommands={
  POST:z.object({id:z.string().uuid(),content:draftContent}).strict(),
  PATCH:draftSchema,DELETE:draftRef,
};
export const commands={
  POST:z.object({id:z.string().uuid(),content:eventFields,source:draftRef.optional()}).strict(),
  PATCH:current.extend({content:eventFields,source:draftRef.optional()}),
  DELETE:current,
};
export function scheduleTarget(env:NodeJS.ProcessEnv) {
  if (env.BNI_HUB_APP!=='1') return null;
  if (env.HUB_DEPLOYMENT_STAGE==='test') return {events:'hub_training_events_test',staff:'hub_training_staff_test',drafts:'hub_training_drafts_test',news:'hub_training_news_test',bucket:'hub-training-test'};
  if (env.HUB_DEPLOYMENT_STAGE==='production') return {events:'hub_training_events',staff:'hub_training_staff',drafts:'hub_training_drafts',news:'hub_training_news',bucket:'hub-training'};
  return null;
}
export function blankEvent(date:string,chapter='코리아 본부'):EventFields {
  return {title:'',course:'기본',date,endDate:date,allDay:false,start:'09:00',end:'10:00',url:'',chapter,who:'',place:'',mode:'미정',description:'',price:null,capacity:null};
}
export const closedMessage='해당 과정의 신청이 마감되었습니다.';
export const deadlinePassed=(item:EventFields,now=Date.now())=>!!item.deadline&&Date.parse(item.deadline+':00+09:00')<=now;
export function registrationState(item:EventFields,count:number|null,now=Date.now()){
  const today=new Date(now+9*3600000).toISOString();
  if(deadlinePassed(item,now)||item.capacity===0||(item.capacity!==null&&count!==null&&count>=item.capacity))return 'full';
  if(item.endDate+'T'+(item.allDay?'23:59':item.end)<today.slice(0,16))return 'past';
  if(count===null||item.capacity===null||item.price===null)return 'pending';
  return 'open';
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
