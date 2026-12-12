import {NextResponse} from 'next/server';
import {z} from 'zod';
import {inboxClient,privateHeaders} from '@/lib/notifications/server';
import {notificationHref} from '@/lib/notifications/model';

export async function GET(request:Request){
  const url=new URL(request.url);
  const id=z.string().uuid().safeParse(url.searchParams.get('id'));
  let path='/notifications';
  if(id.success)try{
    const {db,payUserId}=await inboxClient();
    const row=await db.from('hub_notifications').select('href').eq('id',id.data)
      .eq('pay_user_id',payUserId).maybeSingle();
    if(row.data){
      const dest=notificationHref(row.data.href);
      if(dest.startsWith('/')&&!dest.startsWith('/api/')&&new URL(dest,url).origin===url.origin)path=dest;
      await db.rpc('hub_read_notifications',{p_ids:[id.data]});
    }
  }catch{/* 로그인이 끊긴 경우 알림센터에서 재인증한다. */}
  return NextResponse.redirect(new URL(path,url),{status:303,headers:{...privateHeaders,'Referrer-Policy':'no-referrer'}});
}
