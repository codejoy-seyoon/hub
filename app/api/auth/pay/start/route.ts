import { NextResponse } from 'next/server';
import { destinationKey } from '@/lib/auth/hub-destinations';
import { payOAuthConfig, oauthCookie, expirySeconds, startPayAuthorization } from '@/lib/auth/pay-oauth';
import { payAuthReady, hubCookieName } from '@/lib/auth/hub-session-server';
import { cookies } from 'next/headers';

export async function POST(request:Request) {
  const config=payOAuthConfig();
  if(!config||!payAuthReady())return new Response(null,{status:404});
  const url=new URL(request.url);
  if(url.origin!==config.origin||request.headers.get('origin')!==config.origin)return new Response(null,{status:403});
  if(config.trial && (await cookies()).has(hubCookieName))return NextResponse.redirect(config.origin+'/member?auth=separate',303);
  const flow=startPayAuthorization(config,destinationKey(url.searchParams.get('to')));
  const response=NextResponse.redirect(flow.url,303);
  response.headers.set('Cache-Control','private, no-store');
  response.headers.set('Referrer-Policy','no-referrer');
  response.cookies.set(oauthCookie,flow.cookie,{secure:true,httpOnly:true,path:'/',sameSite:'lax',maxAge:expirySeconds});
  return response;
}
