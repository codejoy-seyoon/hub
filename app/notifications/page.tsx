import type { Metadata } from 'next';
import HubHeader from '@/components/one/HubHeader';
import NotificationCenter from '@/components/notifications/NotificationCenter';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '알림 | BNI Hub', robots: { index: false, follow: false } };
export default function NotificationsPage() { return <><HubHeader/><NotificationCenter/>{process.env.NODE_ENV==='development'&&<a href="/notifications/preview" style={{display:'block',textAlign:'center',padding:20,fontSize:12,color:'#95717e'}}>개발용 알림센터 미리보기</a>}</>; }
