import { createHash } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { payLoginSchema,PayAuthError } from '@/lib/auth/pay-client';
import { establishHubSession,payAuthReady,payAuthorityClient } from '@/lib/auth/hub-session-server';
import { payOAuthConfig } from '@/lib/auth/pay-oauth';
import { trialCookie } from '@/lib/auth/pay-session';
import { cookies } from 'next/headers';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
export async function POST(request:Request) {
  if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'invalid_origin'},{status:403,headers});
  if(!payAuthReady())return Response.json({error:'connection_unavailable'},{status:503,headers});
  if(payOAuthConfig()?.trial===false)return Response.json({error:'pay_redirect_required'},{status:409,headers});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'invalid_input'},{status:400,headers});
  try {
    const body=await request.text();
    if(body.length>4096)return Response.json({error:'invalid_input'},{status:400,headers});
    const parsed=payLoginSchema.safeParse(JSON.parse(body));
    if(!parsed.success)return Response.json({error:'invalid_input'},{status:400,headers});
    // Approximate per-location protection. Bubble still validates all credentials.
    // On hosted environments, absence of a configured limiter fails closed.
    if(process.env.NODE_ENV==='production'){
      const {env}=getCloudflareContext();
      const limiter=(env as unknown as {HUB_LOGIN_LIMIT?:{limit(v:{key:string}):Promise<{success:boolean}>}}).HUB_LOGIN_LIMIT;
      if(!limiter)throw new PayAuthError('connection_unavailable');
      const key=createHash('sha256').update(parsed.data.email.toLowerCase()).digest('hex');
      if(!(await limiter.limit({key:`pay-login:${key}`})).success)throw new PayAuthError('too_many_attempts',429);
    }
    const verified=await payAuthorityClient().login(parsed.data);
    await establishHubSession(verified);
    (await cookies()).set(trialCookie,'',{httpOnly:true,path:'/',secure:true,sameSite:'lax',maxAge:0});
    return Response.json({ok:true},{headers});
  }catch(error){
    const status=error instanceof PayAuthError?error.status:503;
    return Response.json({error:error instanceof PayAuthError?error.code:'connection_unavailable'},{status,headers});
  }
}
