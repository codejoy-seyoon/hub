import {getLibraryAccess} from '@/lib/auth/hub-access';
import {calendarStaff,scheduleStore} from '@/lib/training/server';
import {draftSchema,recordSchema,eventId} from '@/lib/training/calendar';
import {z} from 'zod';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'};
const fail=(status=404)=>new Response(status===403?'멤버 로그인 후 내려받을 수 있습니다.':'파일을 열 수 없습니다.',{status,headers});

export async function GET(request:Request){
  const store=scheduleStore();
  const query=new URL(request.url).searchParams;
  const draft=query.get('draft')==='1';
  const id=(draft?z.string().uuid():eventId).safeParse(query.get('event'));
  const file=z.string().uuid().safeParse(query.get('file'));
  if(!store||!id.success||!file.success)return fail();
  try{
    const lookup=store.db.from(draft?store.drafts:store.events).select('id,revision,content').eq('id',id.data);
    if(draft){
      const staff=await calendarStaff(store);
      if(staff.status!==200)return fail();
      lookup.eq('owner_id',staff.id).not('content','is',null);
    }else lookup.is('deleted_at',null);
    const {data,error}=await lookup.maybeSingle();
    if(error||!data)return fail();
    const row=(draft?draftSchema:recordSchema).parse(data);
    const attached=row.content?.attachments?.find(a=>a.id===file.data);
    if(!attached)return fail();
    if(!draft&&!attached.image&&!(await getLibraryAccess()).allowed){
      if((await calendarStaff(store)).status!==200)return fail(403);
    }
    const bucket=await store.db.storage.getBucket(store.bucket);
    if(bucket.error||bucket.data?.public!==false)return fail(503);
    const blob=await store.db.storage.from(store.bucket).download('files/'+attached.id);
    if(blob.error||!blob.data)return fail();
    return new Response(blob.data,{headers:{...headers,'Content-Type':attached.image||'application/octet-stream',
      'Content-Disposition':attached.image?'inline':"attachment; filename*=UTF-8''"+encodeURIComponent(attached.name).replace(/'/g,'%27')}});
  }catch{return fail(503);}
}
