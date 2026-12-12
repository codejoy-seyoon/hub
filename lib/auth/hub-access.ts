import 'server-only';
import { decideHubAccess, type HubAccess, type HubPermission } from './hub-policy';
import { getHubSession } from './hub-session-server';

// 회원번호는 요청에서 받지 않는다. DB가 현재 로그인과 명단, 원결제 기록을 함께 확인한다.
export async function getHubAccess(required: HubPermission = 'hub.member'):Promise<HubAccess> {
  const current=await getHubSession();
  if(!current)return {allowed:false,reason:'login_required',permissions:[]};
  try {
    const {data,error}=await current.db.rpc('hub_current_membership');
    if(error||!data)return {allowed:false,reason:'integration_unavailable',permissions:[]};
    return decideHubAccess(current.session.payUserId,{...data,profile:current.profile},required);
  } catch {return {allowed:false,reason:'verification_unavailable',permissions:[]};}
}
