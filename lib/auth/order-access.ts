import 'server-only';
import { getHubSession } from './hub-session-server';
import { getHubViewer } from './hub-viewer';
import { createClient } from '@supabase/supabase-js';
import { payPurchase, storePurchase, splitHistory, type PayRow, type StoreRow } from '../orders/history';

// 각 원장의 고유 번호 순으로 끝까지 읽는다. 일부 쪽의 실패를 빈 내역으로 처리하지 않는다.
async function pages<T>(read:(after:string)=>Promise<T[]>, key:(row:T)=>string) {
  const rows:T[]=[];
  let after='';
  for(;;){
    const page=await read(after);
    rows.push(...page);
    if(page.length<200)return rows;
    const next=key(page[page.length-1]);
    if(!next||after===next)throw new Error('invalid_order_cursor');
    after=next;
  }
}

export async function myHubOrders() {
  const viewer=await getHubViewer();
  if(viewer?.trial)return {state:'trial'} as const;
  const current=await getHubSession();
  if(!current||!viewer)return {state:'signed-out'} as const;
  const {payUserId,authUserId}=current.session;
  // 오직 서버에서 확인한 두 식별자로만 조회한다. 이름, 연락처, URL로 주문을 연결하지 않는다.
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.HUB_SUPABASE_SECRET_KEY!,{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{fetch:(url,init)=>fetch(url,{...init,cache:'no-store'})},
  });
  const pay=pages<PayRow>(async after=>{
    let query=db.from('pay_order')
      .select('bubble_id,user_id,is_delete,title,amount_result,status_payment,success_at,created_at,refund_amount,refund_at,form_membership_id,form_renewal_id,form_entrance_id')
      .eq('user_id',payUserId).eq('is_delete','아니오').order('bubble_id').limit(200);
    if(after)query=query.gt('bubble_id',after);
    const {data,error}=await query;
    if(error||!data)throw new Error('pay_history_unavailable');
    return data;
  },row=>row.bubble_id).then(rows=>rows.map(row=>payPurchase(row,payUserId)));
  const hub=pages<StoreRow>(async after=>{
    let query=db.schema('store').from('orders')
      .select('order_no,user_id,domain,status,currency,total_amount,paid_amount,paid_at,created_at,order_items(product_name,quantity)')
      .eq('user_id',authUserId).order('order_no').limit(200);
    if(after)query=query.gt('order_no',after);
    const {data,error}=await query;
    if(error||!data)throw new Error('hub_history_unavailable');
    return data;
  },row=>row.order_no).then(rows=>rows.map(row=>storePurchase(row,authUserId)));
  return {state:'ok',history:splitHistory(await Promise.allSettled([pay,hub]))} as const;
}
