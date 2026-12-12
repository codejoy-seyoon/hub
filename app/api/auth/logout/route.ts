import { cookies } from 'next/headers';
import { oauthCookie, trialResultCookie } from '@/lib/auth/pay-oauth';
import { hubCookieName,hubCookieOptions,hubDatabase } from '@/lib/auth/hub-session-server';

export async function POST(request:Request) {
  const headers={'Cache-Control':'private, no-store'};
  if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'invalid_origin'},{status:403,headers});
  const db=await hubDatabase();
  const result=await db.auth.signOut({scope:'local'});
  (await cookies()).set(hubCookieName,'',{...hubCookieOptions,maxAge:0});
  (await cookies()).set(oauthCookie,'',{...hubCookieOptions,secure:true,maxAge:0});
  (await cookies()).set(trialResultCookie,'',{...hubCookieOptions,secure:true,maxAge:0});
  if(result.error)return Response.json({error:'logout_failed'},{status:503,headers});
  return Response.json({ok:true},{headers});
}
