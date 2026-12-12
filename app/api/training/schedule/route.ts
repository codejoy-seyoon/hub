import { getTraining } from '@/lib/data/trainings';
import { commands,recordSchema,draftCommands,draftSchema,type Draft } from '@/lib/training/calendar';
import { calendarStaff,scheduleStore,publicSchedule } from '@/lib/training/server';

import {readPayload,saveAttachments} from '@/lib/training/uploads';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
const fail=(error:string,status:number)=>Response.json({error},{status,headers});
const busy=()=>fail('일정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',503);
const conflict=()=>fail('다른 곳에서 변경된 일정입니다. 내용을 복사하고 새로고침해 주세요.',409);
const bad=()=>fail('일정과 첨부파일을 확인해 주세요.',400);
const isDraft=(req:Request)=>new URL(req.url).searchParams.get('draft')==='1';
type Store=NonNullable<ReturnType<typeof scheduleStore>>;

async function authorize(req:Request,store:Store){
  const staff=await calendarStaff(store);
  if(staff.status!==200)return fail('일정 관리 권한을 확인할 수 없습니다. 다시 로그인해 주세요.',staff.status);
  if(req.headers.get('x-calendar-account')!==staff.binding)return fail('로그인 계정이 변경됐습니다. 새로고침해 주세요.',409);
  return staff;
}

async function save(request:Request) {
  if(request.headers.get('origin')!==new URL(request.url).origin)return fail('요청 출처를 확인해 주세요.',403);
  const store=scheduleStore();
  if(!store)return fail('일정 관리가 비활성화되었습니다.',403);
  try{
    const staff=await authorize(request,store);
    if(staff instanceof Response)return staff;
    const input=await readPayload(request);
    if(input instanceof Response)return input;
    const {uploads,payload}=input;
    const draft=isDraft(request);
    const method=request.method as keyof typeof commands;
    const result=(draft?draftCommands:commands)[method].safeParse(payload);
    if(!result.success)return bad();
    const op=result.data;
    const id=op.id;
    const revision='revision' in op?op.revision:0;
    const content='content' in op?op.content:null;
    const source='source' in op?op.source:undefined;
    if(!content&&uploads.length)return bad();
    if(!draft&&method!=='POST'&&!revision&&!getTraining(id))return conflict();

    // 참조할 수 있는 파일은 이 일정이나 본인 임시글에 이미 연결된 것뿐이다.
    let previous:Draft|undefined;
    const ref=draft&&revision?{id,revision}:source;
    if(ref){
      const {data,error}=await store.db.from(store.drafts).select('id,revision,content')
        .eq('id',ref.id).eq('owner_id',staff.id).eq('revision',ref.revision).not('content','is',null).maybeSingle();
      if(error)return busy();
      if(!data)return conflict();
      previous=draftSchema.parse(data);
    }
    const target=draft?((content as Draft['content']|null)?.target):method==='PATCH'?{id,revision}:undefined;
    if(previous&&content){
      const original=previous.content.target;
      if(original?.id!==target?.id||original?.revision!==target?.revision||(!draft&&!target&&previous.id!==id))return conflict();
    }
    if(content){
      const retained=previous?.content.attachments?.slice()??[];
      if(target?.revision){
        const {data,error}=await store.db.from(store.events).select('id,revision,content').eq('id',target.id)
          .eq('revision',target.revision).is('deleted_at',null).maybeSingle();
        if(error)return busy();
        if(!data)return conflict();
        retained.push(...(recordSchema.parse(data).content?.attachments??[]));
      }else if(target&&!getTraining(target.id))return conflict();
      const files=content.attachments??[];
      if(files.some(item=>!retained.some(old=>JSON.stringify(old)===JSON.stringify(item))))return bad();
      if(uploads.length){
        const saved=await saveAttachments(store,uploads,files);
        if(saved instanceof Response)return saved;
        content.attachments=saved;
      }
    }
    const now=new Date().toISOString();
    const patch={content,revision:revision+1,updated_at:now};
    const eventPatch={...patch,updated_by:staff.id,deleted_at:method==='DELETE'?now:null};
    const table=store.db.from(draft?store.drafts:store.events);
    const mutation=revision===0
      ? table.insert(draft?{id,owner_id:staff.id,...patch}:{id,created_by:staff.id,...eventPatch})
      : draft?table.update(patch).eq('id',id).eq('owner_id',staff.id).eq('revision',revision).not('content','is',null)
        :table.update(eventPatch).eq('id',id).eq('revision',revision).is('deleted_at',null);
    const {data,error}=await mutation.select('id,revision,content').maybeSingle();
    if(error)return error.code==='23505'?conflict():busy();
    if(!data)return conflict();
    // 발행이 끝난 뒤에만 이 작성자가 불러온 버전을 닫는다. 새 버전은 보존한다.
    if(source)await store.db.from(store.drafts).update({content:null,updated_at:now,revision:source.revision+1})
      .eq('id',source.id).eq('owner_id',staff.id).eq('revision',source.revision);
    return Response.json(draft?data:recordSchema.parse(data),{headers,status:method==='POST'?201:200});
  }catch{return busy();}
}

export async function GET(request:Request){
  const store=scheduleStore();
  if(!store)return fail('일정 조회가 비활성화되었습니다.',403);
  if(isDraft(request)){
    try{
      const staff=await authorize(request,store);
      if(staff instanceof Response)return staff;
      const {data,error}=await store.db.from(store.drafts).select('id,revision,content')
        .eq('owner_id',staff.id).not('content','is',null).order('updated_at',{ascending:false});
      if(error||!data)throw new Error();
      return Response.json(draftSchema.array().parse(data),{headers});
    }catch{return fail('임시저장 목록을 불러오지 못했습니다.',503);}
  }
  const data=await publicSchedule();
  return Response.json(data,{headers,status:data.unavailable?503:200});
}

export const POST=save;
export const PATCH=save;
export const DELETE=save;
