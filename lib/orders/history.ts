export const services={
  membership:'멤버십',training:'트레이닝',store:'스토어',event:'이벤트',reservation:'스페이스',
  stay:'스테이',ebook:'전자책',pay:'기타 BNI Pay',other:'기타 주문',
} as const;
export type Service=keyof typeof services;
export const statuses={
  paid:'결제 완료',partial:'부분 환불',refunded:'환불',canceled:'취소',reversed:'취소·환불',
  waiting:'결제 대기',failed:'결제 실패',unknown:'확인 중',
} as const;
export type Status=keyof typeof statuses;
export type Purchase={
  id:string;source:'pay'|'store';service:Service;title:string;at:string|null;status:Status;
  amount:number|null;refund:number|null;refundAt:string|null;currency:string;
  items:{name:string;quantity:number}[];
};
export type History={orders:Purchase[];failed:Purchase['source'][]};
export type PayRow={
  user_id:string;bubble_id:string;title:string|null;amount_result:number|null;status_payment:string|null;
  created_at:string|null;success_at:string|null;refund_at:string|null;refund_amount:number|null;
  form_membership_id:string|null;form_renewal_id:string|null;form_entrance_id:string|null;is_delete:string|null;
};
export type StoreRow={
  user_id:string;order_no:string;domain:string;status:string;currency:string;paid_at:string|null;created_at:string;
  total_amount:number;paid_amount:number;order_items:{product_name:string;quantity:number}[]|null;
};
function money(value:unknown){
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0?value:null;
}
function when(value:string|null){
  return value&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
}
export function payPurchase(row:PayRow,owner:string):Purchase|null{
  if(!owner||row.user_id!==owner||row.is_delete!=='아니오'||!row.bubble_id)return null;
  const amount=money(row.amount_result);
  const refund=money(row.refund_amount);
  const reversed=!!row.refund_at||row.status_payment==='취소/환불'||(refund??0)>0;
  let status:Status='unknown';
  if(reversed){
    status=refund&&amount&&refund<amount?'partial':refund&&refund===amount?'refunded':'reversed';
  }else if(row.status_payment==='결제 완료'&&row.success_at)status='paid';
  else if(row.status_payment==='결제 취소'||row.status_payment==='취소')status='canceled';
  else if(row.status_payment==='결제 실패')status='failed';
  else if(row.status_payment==='결제 대기'||row.status_payment==='결제 전')status='waiting';
  const label=row.form_renewal_id?'멤버십 갱신':row.form_membership_id?'멤버십 가입':row.form_entrance_id?'입회비':'';
  return {id:row.bubble_id,service:label?'membership':'pay',title:row.title?.trim()||label||'BNI Pay 결제',
    status,amount,at:when(row.success_at)||when(row.created_at),refund:refund||null,
    refundAt:when(row.refund_at),currency:'KRW',source:'pay',items:[]};
}
export function storePurchase(row:StoreRow,owner:string):Purchase|null{
  if(!owner||row.user_id!==owner||!row.order_no)return null;
  const service:Service=Object.hasOwn(services,row.domain)?row.domain as Service:'other';
  const status:Status=row.status==='pending_payment'?'waiting':row.status==='payment_failed'?'failed':
    row.status==='canceled'?'canceled':row.status==='refunded'?'refunded':row.status==='partially_refunded'?'partial':
    row.status==='paid'?'paid':'unknown';
  const items=(row.order_items??[]).map(i=>({name:i.product_name,quantity:i.quantity}));
  const amount=status==='paid'?money(row.paid_amount):money(row.paid_amount)||money(row.total_amount);
  return {id:row.order_no,source:'store',service,status,items,
    title:items.length?items[0].name+(items.length>1?' 외 '+(items.length-1)+'건':''):services[service]+' 주문',
    amount,at:when(row.paid_at)||when(row.created_at),refund:null,refundAt:null,currency:row.currency.trim()};
}
export function splitHistory(results:PromiseSettledResult<(Purchase|null)[]>[]):History{
  const sources=['pay','store'] as const;
  const failed:Purchase['source'][]=[];
  const all=new Map<string,Purchase>();
  results.forEach((result,index)=>{
    if(result.status==='rejected'){failed.push(sources[index]);return;}
    for(const order of result.value)if(order)all.set(order.source+'/'+order.id,order);
  });
  return {orders:[...all.values()].sort((a,b)=>(b.at??'').localeCompare(a.at??'')||b.id.localeCompare(a.id)),failed};
}
export function totals(rows:Purchase[]){
  let paid=0,refunded=0,uncertain=0;
  for(const row of rows){
    if(row.status==='failed'||row.status==='waiting'||row.status==='canceled')continue;
    if(row.currency!=='KRW'||row.amount===null||row.status==='unknown'||row.status==='reversed'||
      (row.status==='partial'&&(!row.refund||row.refund>=row.amount))){uncertain++;continue;}
    paid+=row.amount;
    if(row.status==='refunded')refunded+=row.amount;
    if(row.status==='partial')refunded+=row.refund!;
  }
  return {paid,refunded,net:paid-refunded,uncertain};
}
