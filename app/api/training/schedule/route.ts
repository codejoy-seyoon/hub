import { commands, recordSchema } from '@/lib/training/calendar';
import { calendarStaff, scheduleStore, publicSchedule } from '@/lib/training/server';
import { getTraining } from '@/lib/data/trainings';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
const fail=(error:string,status:number)=>Response.json({error},{status,headers});
const busy=()=>fail('일정을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',503);
const conflict=()=>fail('다른 곳에서 변경된 일정입니다. 내용을 복사하고 새로고침해 주세요.',409);

async function save(request:Request) {
  if(request.headers.get('origin')!==new URL(request.url).origin)return fail('요청 출처를 확인해 주세요.',403);
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return fail('요청 형식을 확인해 주세요.',415);
  const store=scheduleStore();
  if(!store)return fail('일정 관리가 비활성화되었습니다.',403);
  try {
    const staff=await calendarStaff(store);
    if(staff.status!==200)return fail('일정 관리 권한을 확인할 수 없습니다. 다시 로그인해 주세요.',staff.status);
    if(request.headers.get('x-calendar-account')!==staff.binding)return fail('로그인 계정이 변경됐습니다. 새로고침해 주세요.',409);
    const length=Number(request.headers.get('content-length'));
    if(!length||length>65536)return fail('입력한 내용의 길이를 확인해 주세요.',413);
    const method=request.method as keyof typeof commands;
    const result=commands[method].safeParse(await request.json().catch(()=>null));
    if(!result.success)return fail('제목, 일시와 링크를 확인해 주세요.',400);
    const id=result.data.id;
    const revision='revision' in result.data?result.data.revision:0;
    if(method!=='POST'&&!revision&&!getTraining(id))return conflict();
    const now=new Date().toISOString();
    const patch={
      content:'content' in result.data?result.data.content:null,
      revision:revision+1,updated_by:staff.id,updated_at:now,
      deleted_at:method==='DELETE'?now:null,
    };
    // 예시 강좌도 처음 바꿀 때만 별도 행을 만든다. 원본과 결제 정보는 변경하지 않는다.
    const table=store.db.from(store.events);
    const mutation=revision===0
      ? table.insert({id,created_by:staff.id,...patch})
      : table.update(patch).eq('id',id).eq('revision',revision).is('deleted_at',null);
    const {data,error}=await mutation.select('id,revision,content').maybeSingle();
    if(error)return error.code==='23505'?conflict():busy();
    if(!data)return conflict();
    return Response.json(recordSchema.parse(data),{headers,status:method==='POST'?201:200});
  } catch {return busy();}
}

export async function GET(){
  if(!scheduleStore())return fail('일정 조회가 비활성화되었습니다.',403);
  const data=await publicSchedule();
  return Response.json(data,{headers,status:data.unavailable?503:200});
}

export const POST=save;
export const PATCH=save;
export const DELETE=save;
