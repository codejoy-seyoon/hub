import type { HubAccess, HubMemberProfile } from './hub-policy';

// 현역 명단이 비어 있을 때 테스트용 멤버 나눔터에 한해 Pay 신청·결제 기록을 확인한다.
// 운영 자료, 임원 자격, 다른 서비스 권한으로 재사용하지 않는다.
type Order = {
  user_id: string; bubble_id: string; status_payment: string | null; is_delete: string | null;
  success_at: string | null; refund_at: string | null; refund_amount: number | null;
  form_membership_id: string | null; form_renewal_id: string | null;
};
type Submission = {user_id:string; order_id:string; bubble_id:string; status_submit:string|null; is_delete:string|null};

export function testLibraryMember(
  payUserId:string, profile:HubMemberProfile, order:Order|null, form:Submission|null
):HubAccess {
  const denied=(reason: Extract<HubAccess,{allowed:false}>['reason']):HubAccess=>({allowed:false,reason,permissions:[]});
  if(!payUserId || !order)return denied('payment_required');
  if(payUserId!==order.user_id)return denied('identity_mismatch');
  if(order.status_payment==='취소/환불'||order.refund_at!=null||Number(order.refund_amount??0)!==0||
      order.is_delete==='네')return denied('membership_revoked');
  if(order.is_delete!=='아니오'||order.status_payment!=='결제 완료'||!order.success_at||!Number.isFinite(Date.parse(order.success_at)))
    return denied('payment_required');
  if(!form||form.user_id!==payUserId||form.order_id!==order.bubble_id||
      Boolean(order.form_membership_id)===Boolean(order.form_renewal_id)||
      form.bubble_id!==(order.form_membership_id||order.form_renewal_id)||
      form.status_submit!=='제출 완료'||form.is_delete!=='아니오')return denied('application_required');
  return {allowed:true,payUserId,profile,permissions:['hub.member'],revision:Math.floor(Date.parse(order.success_at)/1000)};
}
