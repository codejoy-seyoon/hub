import { getInbox, inboxClient, inboxError, InboxError, privateHeaders } from '@/lib/notifications/server';
import { readSchema } from '@/lib/notifications/model';
export const dynamic='force-dynamic';
export async function GET(request:Request) {
  try { return Response.json(await getInbox(new URL(request.url).searchParams),{headers:privateHeaders}); }
  catch (error) { return inboxError(error); }
}
export async function PATCH(request:Request) {
  try {
    if (request.headers.get('origin')!==new URL(request.url).origin) throw new InboxError(403,'invalid_origin');
    const text=await request.text();
    if (text.length>6000) throw new InboxError(413,'request_too_large');
    let payload;
    try { payload=readSchema.parse(JSON.parse(text)); } catch { throw new InboxError(400,'invalid_request'); }
    const {db}=await inboxClient();
    const {data,error}=await db.rpc('hub_read_notifications','ids' in payload ? {p_ids:payload.ids} : {p_before:payload.before});
    if (error) throw new InboxError(503,'save_failed');
    return Response.json({updated:data},{headers:privateHeaders});
  } catch(error) { return inboxError(error); }
}
