import { cookies } from 'next/headers';
import {detachDevice} from '@/lib/notifications/device-server';
import { oauthCookie } from '@/lib/auth/pay-oauth';
import { trialCookie } from '@/lib/auth/pay-session';
import { hubCookieName,hubCookieOptions,hubDatabase } from '@/lib/auth/hub-session-server';

export async function POST(request:Request) {
  const headers={'Cache-Control':'private, no-store'};
  if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'invalid_origin'},{status:403,headers});
  const jar=await cookies();
  const real=jar.has(hubCookieName);
  let detached=true;
  try{await detachDevice();}catch{detached=false;}
  const result=real?await (await hubDatabase()).auth.signOut({scope:'local'}):null;
  jar.set(hubCookieName,'',{...hubCookieOptions,maxAge:0});
  jar.set(oauthCookie,'',{...hubCookieOptions,secure:true,maxAge:0});
  jar.set(trialCookie,'',{...hubCookieOptions,secure:true,maxAge:0});
  if(result?.error)return Response.json({error:'logout_failed'},{status:503,headers});
  if(!detached)return Response.json({error:'device_remove_failed'},{status:503,headers});
  return Response.json({ok:true},{headers});
}
