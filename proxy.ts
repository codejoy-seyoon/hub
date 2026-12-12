import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

// Hub 외부의 기존 스토어·이벤트 배포는 영향을 받지 않는다.
export async function proxy(request: NextRequest) {
  const hub=process.env.BNI_HUB_APP==='1';
  const testing=process.env.HUB_DEPLOYMENT_STAGE==='test';
  const path=request.nextUrl.pathname;
  const commerceReady=process.env.HUB_DEPLOYMENT_STAGE==='production' && process.env.HUB_COMMERCE_ENABLED==='1';
  if (hub && (/^\/api\/envcheck(?:\/|$)/.test(path) ||
      (!commerceReady && /^\/api\/(orders|payments|lookup|reservations)(?:\/|$)/.test(path)))) {
    return NextResponse.json({error:testing?'test_environment_unavailable':'service_unavailable'},{
      status:403,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'},
    });
  }
  let response=NextResponse.next({request});
  if(process.env.BNI_HUB_APP==='1' && process.env.HUB_PAY_AUTH_ENABLED==='1' && request.cookies.getAll().some(c=>c.name.startsWith('bni-hub-auth'))){
    const db=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
      cookieOptions:{name:'bni-hub-auth',httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/'},
      cookies:{getAll:()=>request.cookies.getAll(),setAll(values:{name:string;value:string;options:CookieOptions}[]){
        values.forEach(({name,value})=>request.cookies.set(name,value));
        response=NextResponse.next({request});
        values.forEach(({name,value,options})=>response.cookies.set(name,value,{...options,httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/'}));
      }},
    });
    // This only renews the Hub session; protected handlers also verify Pay live.
    await db.auth.getUser();
  }
  if(hub&&path==='/orders')response.headers.set('Cache-Control','private, no-store');
  if(testing)response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

export const config={matcher:['/api/:path*','/((?!_next/static|_next/image|pwa/|assets/|store-web/|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2)$).*)']};
