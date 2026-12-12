import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { decodeCursor, encodeCursor, notificationHref, sources, type HubNotification } from './model';

export class InboxError extends Error {
  constructor(public status:number, public code:string) { super(code); }
}
export async function inboxClient() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) throw new InboxError(503,'connection_unavailable');
  const db = await createClient();
  // Supabase validates the access token; browser user IDs are never accepted.
  const {data,error} = await db.auth.getUser();
  if (error || !data.user) throw new InboxError(401,'login_required');
  const account = await db.from('hub_accounts').select('pay_user_id').eq('auth_user_id',data.user.id).is('revoked_at',null).maybeSingle();
  if (account.error) throw new InboxError(503,'connection_unavailable');
  if (!account.data) throw new InboxError(403,'account_not_linked');
  return {db,payUserId:account.data.pay_user_id as string};
}
export async function getInbox(params:URLSearchParams) {
  const {db,payUserId} = await inboxClient();
  if (params.get('summary')==='1') {
    const {count,error}=await db.from('hub_notifications').select('id',{count:'exact',head:true}).eq('pay_user_id',payUserId).is('read_at',null);
    if(error)throw new InboxError(503,'load_failed');
    return {unreadCount:count??0};
  }
  const source=params.get('source'), unread=params.get('unread')==='1';
  if (source && !sources.includes(source as typeof sources[number])) throw new InboxError(400,'invalid_filter');
  let cursor;
  try { cursor=decodeCursor(params.get('cursor')); } catch { throw new InboxError(400,'invalid_cursor'); }
  // PostgreSQL transaction time, not the device clock, is used for read-all cutoff.
  const clock = await db.rpc('hub_notification_snapshot');
  if (clock.error || typeof clock.data!=='string') throw new InboxError(503,'connection_unavailable');
  let query=db.from('hub_notifications').select('id,source,title,body,href,created_at,occurred_at,read_at').eq('pay_user_id',payUserId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(31);
  if (source) query=query.eq('source',source);
  if (unread) query=query.is('read_at',null);
  if (cursor) query=query.or(`created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`);
  const [rows,count]=await Promise.all([query,db.from('hub_notifications').select('id',{count:'exact',head:true}).eq('pay_user_id',payUserId).is('read_at',null)]);
  if (rows.error || count.error) throw new InboxError(503,'load_failed');
  const items=(rows.data ?? []).slice(0,30).map(row=>({...row,href:notificationHref(row.href)})) as HubNotification[];
  return {items,unreadCount:count.count ?? 0,nextCursor:(rows.data?.length ?? 0)>30 ? encodeCursor(items[items.length-1]) : null,snapshotAt:clock.data};
}
export const privateHeaders={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
export function inboxError(error:unknown) {
  return Response.json({error:error instanceof InboxError ? error.code : 'load_failed'},{status:error instanceof InboxError ? error.status : 503,headers:privateHeaders});
}
