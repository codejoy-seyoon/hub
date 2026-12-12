import 'server-only';
import {cache} from 'react';
import {cookies} from 'next/headers';
import {getHubSession,payAuthReady,hubCookieName} from './hub-session-server';
import {payOAuthConfig} from './pay-oauth';
import {trialCookie,openTrialSession} from './pay-session';
import {PayClient} from './pay-client';

// 표시용 프로필만 반환한다. 운영 권한·결제·알림 API는 반드시 getHubSession을 사용한다.
export const getHubViewer=cache(async()=>{
  if(process.env.BNI_HUB_APP!=='1')return null;
  const jar=await cookies();
  if(!jar.has(trialCookie)){
    const real=await getHubSession();
    return real?{profile:real.profile,trial:false as const,payUserId:real.session.payUserId,
      separatePay:!real.session.viaPay||process.env.HUB_PAY_OAUTH_MODE!=='live'}:null;
  }
  const config=payOAuthConfig();
  if(!payAuthReady()||!config?.trial||jar.has(hubCookieName))return null;
  const trial=openTrialSession(jar.get(trialCookie)?.value,process.env.HUB_SESSION_KEY!);
  if(!trial)return null;
  try {
    const identity=await new PayClient(config.pay+'/api/1.1/wf').identity(trial.token);
    if(identity.pay_user_id!==trial.payUserId)return null;
    return {profile:{name:identity.name,photoUrl:identity.photo_url??null},trial:true as const,payUserId:identity.pay_user_id,separatePay:false};
  }catch{return null;}
});
