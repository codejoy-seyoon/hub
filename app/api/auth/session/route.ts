import { inspectHubSession } from '@/lib/auth/hub-session-server';

// 앱 재실행 확인용. 인증 정보나 프로필은 반환하지 않는다.
export async function GET() {
  const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
  const {state}=await inspectHubSession();
  return new Response(null,{status:state==='active'?204:state==='signed-out'?401:503,headers});
}
