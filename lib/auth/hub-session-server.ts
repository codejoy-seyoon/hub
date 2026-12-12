import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { createClient as createAdmin } from '@supabase/supabase-js';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { validHubAuthMode } from './pay-oauth';
import { PayClient, PayAuthError } from './pay-client';
import { openPaySession, payAuthIdentity, sealPaySession, trialCookie } from './pay-session';

export const hubCookieName=process.env.NODE_ENV==='production'?'__Host-bni-pay-session':'bni-pay-session';
export const hubCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/'};
export const hubSupabaseCookies={...hubCookieOptions,name:'bni-hub-auth'};
export function payAuthReady() {
  return process.env.BNI_HUB_APP==='1' && process.env.HUB_PAY_AUTH_ENABLED==='1' && validHubAuthMode(process.env) &&
    Boolean(process.env.HUB_SESSION_KEY && process.env.HUB_SUPABASE_SECRET_KEY && process.env.HUB_PAY_API_BASE);
}
export function payAuthorityClient() {
  if (!payAuthReady())throw new PayAuthError('connection_unavailable');
  return new PayClient(process.env.HUB_PAY_API_BASE!);
}
export async function hubDatabase() {
  const jar=await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
    cookieOptions:hubSupabaseCookies,
    cookies:{getAll:()=>jar.getAll(),setAll(values:{name:string;value:string;options:CookieOptions}[]){try{values.forEach(({name,value,options})=>jar.set(name,value,{...options,...hubCookieOptions}));}catch{/* Server components cannot write; API/proxy refreshes. */}}},
  });
}
// 인증 실패와 일시적인 연결 장애를 구분한다. 둘 다 보호된 정보를 반환하지 않는다.
const signedOut={state:'signed-out',current:null} as const;
const unavailable={state:'unavailable',current:null} as const;
export const inspectHubSession=cache(async()=>{
  if(process.env.BNI_HUB_APP!=='1')return signedOut;
  // 인증 키는 Worker에서만 제공된다. 빌드 시에도 쿠키를 먼저 요청해야
  // 회원별 화면이 비로그인 공용 HTML로 미리 생성되지 않는다.
  const jar=await cookies();
  if(jar.has(trialCookie)||!jar.has(hubCookieName))return signedOut;
  if(!payAuthReady())return unavailable;
  const session=openPaySession(jar.get(hubCookieName)?.value,process.env.HUB_SESSION_KEY!);
  if(!session || (process.env.HUB_PAY_OAUTH_MODE==='live' && !session.viaPay))return signedOut;
  try {
    const db=await hubDatabase();
    const {data,error}=await db.auth.getUser();
    if(error)return error.name==='AuthSessionMissingError'||[400,401,403].includes(error.status??0)?signedOut:unavailable;
    if(data.user?.id!==session.authUserId||data.user.app_metadata?.pay_user_id!==session.payUserId)return signedOut;
    const linked=await db.from('hub_accounts').select('pay_user_id').eq('auth_user_id',session.authUserId).is('revoked_at',null).maybeSingle();
    if(linked.error)return unavailable;
    if(linked.data?.pay_user_id!==session.payUserId)return signedOut;
    const identity=await payAuthorityClient().identity(session.token);
    if(identity.pay_user_id!==session.payUserId)return signedOut;
    return {state:'active' as const,current:{db,session,profile:{name:identity.name,photoUrl:identity.photo_url??null}}};
  }catch(error){
    return error instanceof PayAuthError&&[401,403].includes(error.status)?signedOut:unavailable;
  }
});
export const getHubSession=async()=>(await inspectHubSession()).current;

/** Only call after a successful native Bubble login AND authenticated identity read. */
export async function establishHubSession(verified:Awaited<ReturnType<PayClient['login']>>,viaPay=false) {
  if(!payAuthReady())throw new PayAuthError('connection_unavailable');
  if(viaPay!==(process.env.HUB_PAY_OAUTH_MODE==='live')||verified.identity.pay_user_id!==verified.user_id)
    throw new PayAuthError('identity_mismatch',403);
  const admin=createAdmin(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.HUB_SUPABASE_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const identity=payAuthIdentity(verified.identity.pay_user_id);
  const record=await admin.from('pay_user').select('bubble_id').eq('bubble_id',verified.user_id).maybeSingle();
  if(record.error)throw new PayAuthError('connection_unavailable');
  if(!record.data)throw new PayAuthError('account_sync_pending',409);
  const link=await admin.from('hub_accounts').select('pay_user_id,revoked_at').eq('auth_user_id',identity.id).maybeSingle();
  if(link.error)throw new PayAuthError('connection_unavailable');
  if(link.data&&(link.data.revoked_at||link.data.pay_user_id!==verified.user_id))throw new PayAuthError('account_unavailable',403);
  let user=await admin.auth.admin.getUserById(identity.id);
  if(user.error&&user.error.status!==404)throw new PayAuthError('connection_unavailable');
  if(!user.data.user){
    await admin.auth.admin.createUser({id:identity.id,email:identity.email,email_confirm:true,app_metadata:{provider:'bni_pay',pay_user_id:verified.user_id}});
    user=await admin.auth.admin.getUserById(identity.id);
  }
  if(user.error||user.data.user?.email!==identity.email||user.data.user.app_metadata?.pay_user_id!==verified.user_id)throw new PayAuthError('account_unavailable',403);
  if(!link.data){
    const insert=await admin.from('hub_accounts').upsert({auth_user_id:identity.id,pay_user_id:verified.user_id},{onConflict:'auth_user_id',ignoreDuplicates:true});
    if(insert.error)throw new PayAuthError('connection_unavailable');
  }
  // Generate only: no email is sent, and the token never leaves this server flow.
  const generated=await admin.auth.admin.generateLink({type:'magiclink',email:identity.email});
  if(generated.error||generated.data.user.id!==identity.id)throw new PayAuthError('connection_unavailable');
  const db=await hubDatabase();
  const result=await db.auth.verifyOtp({type:'magiclink',token_hash:generated.data.properties.hashed_token});
  if(result.error||result.data.user?.id!==identity.id)throw new PayAuthError('connection_unavailable');
  const maxAge=Math.min(verified.expires,8*60*60);
  const value=sealPaySession({payUserId:verified.user_id,token:verified.token,authUserId:identity.id,viaPay,expiresAt:Date.now()+maxAge*1000},process.env.HUB_SESSION_KEY!);
  const {detachDevice}=await import('@/lib/notifications/device-server');
  await detachDevice(verified.user_id);
  (await cookies()).set(hubCookieName,value,{...hubCookieOptions,maxAge});
}
