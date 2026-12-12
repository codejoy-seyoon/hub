import type { Metadata } from 'next';
import HubHeader from '@/components/one/HubHeader';
import { getHubViewer } from '@/lib/auth/hub-viewer';
import NotificationCenter from '@/components/notifications/NotificationCenter';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '알림 | BNI Hub', robots: { index: false, follow: false } };
export default async function NotificationsPage() {
  const viewer=await getHubViewer();
  return <><HubHeader/>{viewer?.trial?
    <main className="mx-auto max-w-2xl p-10"><h1 className="mb-4 text-2xl font-bold">알림</h1><p>개발용 로그인 시험 중에는 실제 회원 알림을 불러오지 않습니다.</p></main>
    : <NotificationCenter/>}
    {process.env.NODE_ENV==='development'&&<a href="/notifications/preview" style={{display:'block',textAlign:'center',padding:20,fontSize:12,color:'#95717e'}}>개발용 알림센터 미리보기</a>}</>;
}
