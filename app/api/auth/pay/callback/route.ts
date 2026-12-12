import { NextResponse, type NextRequest } from 'next/server';
import { afterLogin } from '@/lib/auth/hub-destinations';
import { exchangePayCode, oauthCookie, payOAuthConfig, verifyPayCallback, trialReceipt, trialResultCookie, expirySeconds } from '@/lib/auth/pay-oauth';
import { PayClient } from '@/lib/auth/pay-client';
import { establishHubSession, getHubSession, payAuthReady } from '@/lib/auth/hub-session-server';

export async function GET(request:NextRequest) {
  const config=payOAuthConfig();
  if(!config||!payAuthReady())return new Response(null,{status:404});
  const finish=(path:string)=>{
    const response=NextResponse.redirect(new URL(path,config.origin),303);
    response.headers.set('Cache-Control','private, no-store');
    response.headers.set('Referrer-Policy','no-referrer');
    response.cookies.set(oauthCookie,'',{secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:0});
    return response;
  };
  const reject=()=>finish('/member?auth=failed');
  const flow=verifyPayCallback(config,request.cookies.get(oauthCookie)?.value,new URL(request.url));
  if(!flow)return reject();
  try {
    const client=new PayClient(config.pay+'/api/1.1/wf');
    const verified=await client.verifyCredentials(await exchangePayCode(config,flow));
    // 개발 DB는 운영과 분리된다. 운영 회원 연결·주문·권한을 절대 생성하지 않는다.
    if(config.trial) {
      const response=finish('/member?auth=verified');
      response.cookies.set(trialResultCookie,trialReceipt(config),{secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:expirySeconds});
      return response;
    }
    if(process.env.HUB_PAY_API_BASE!==config.pay+'/api/1.1/wf')return reject();
    const existing=await getHubSession();
    if(existing && existing.session.payUserId!==verified.user_id)return finish('/member?auth=mismatch');
    await establishHubSession(verified);
    return finish(afterLogin(flow.to));
  } catch { return reject(); }
}
