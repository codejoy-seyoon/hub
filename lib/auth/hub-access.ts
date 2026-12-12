import 'server-only';
import { decideHubAccess, type HubAccess, type HubPermission } from './hub-policy';
import { getHubSession } from './hub-session-server';
import { createClient } from '@supabase/supabase-js';
import { testLibraryMember } from './library-membership';

// 회원번호는 요청에서 받지 않는다. DB가 현재 로그인과 명단, 원결제 기록을 함께 확인한다.
export async function getHubAccess(required: HubPermission = 'hub.member'):Promise<HubAccess> {
  return checkMembership(await getHubSession(),required);
}
async function checkMembership(current:Awaited<ReturnType<typeof getHubSession>>,required:HubPermission):Promise<HubAccess>{
  if(!current)return {allowed:false,reason:'login_required',permissions:[]};
  try {
    const rpc=process.env.HUB_DEPLOYMENT_STAGE==='production'?'hub_production_membership':'hub_current_membership';
    const {data,error}=await current.db.rpc(rpc);
    if(error)return {allowed:false,reason:'verification_unavailable',permissions:[]};
    if(!data)return {allowed:false,reason:'integration_unavailable',permissions:[]};
    return decideHubAccess(current.session.payUserId,{...data,profile:current.profile},required);
  } catch {return {allowed:false,reason:'verification_unavailable',permissions:[]};}
}

// 일반 자료실의 테스트 화면에 한정한다. 운영 권한 판정과 계정·결제 원본은 그대로 둔다.
export async function getLibraryAccess():Promise<HubAccess> {
  const current=await getHubSession();
  if(!current)return {allowed:false,reason:'login_required',permissions:[]};
  const access=await checkMembership(current,'hub.member');
  if(access.allowed||access.reason!=='integration_unavailable'||process.env.HUB_DEPLOYMENT_STAGE!=='test')return access;
  const id=current.session.payUserId;
  const unavailable:HubAccess={allowed:false,reason:'verification_unavailable',permissions:[]};
  try {
    const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.HUB_SUPABASE_SECRET_KEY!,{
      auth:{persistSession:false,autoRefreshToken:false},
    });
    // 명단 도입 이후에는 누락·회수된 사용자를 과거 결제 건으로 다시 허용하지 않는다.
    const roster=await db.from('hub_member_roster').select('checked_at',{count:'exact',head:true});
    if(roster.error||roster.count!==0)return access;
    // 결제 후 취소된 건도 포함한다. 취소를 건너뛰고 이전 결제 건으로 입장시키지 않는다.
    const {data:order,error}=await db.from('pay_order')
      .select('user_id,bubble_id,status_payment,is_delete,success_at,refund_at,refund_amount,form_membership_id,form_renewal_id')
      .eq('user_id',id).or('form_membership_id.not.is.null,form_renewal_id.not.is.null')
      .not('success_at','is',null).order('success_at',{ascending:false}).order('modified_at',{ascending:false}).limit(1).maybeSingle();
    if(error)return unavailable;
    if(!order)return {allowed:false,reason:'payment_required',permissions:[]};
    const formId=order.form_membership_id||order.form_renewal_id;
    if(!formId)return unavailable;
    const form=await db.from(order.form_membership_id?'pay_form_membership':'pay_form_renewal')
      .select('bubble_id,user_id,order_id,status_submit,is_delete').eq('user_id',id)
      .eq('bubble_id',formId).eq('order_id',order.bubble_id).maybeSingle();
    if(form.error)return unavailable;
    return testLibraryMember(id,current.profile,order,form.data);
  } catch {return unavailable;}
}
