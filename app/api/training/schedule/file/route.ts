import {getLibraryAccess} from '@/lib/auth/hub-access';
import {calendarStaff,scheduleStore} from '@/lib/training/server';
import {draftSchema,recordSchema,eventId} from '@/lib/training/calendar';
import {z} from 'zod';

import {fileFailure as fail,serveAttachment} from '@/lib/training/uploads';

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
    return await serveAttachment(store,attached);
  }catch{return fail(503);}
}
