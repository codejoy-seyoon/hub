import {notFound} from 'next/navigation';
import NotificationCenter from '@/components/notifications/NotificationCenter';
export const dynamic='force-dynamic';
export const metadata={title:'알림센터 미리보기 | BNI Hub',robots:{index:false,follow:false}};
export default function Preview(){if(process.env.NODE_ENV!=='development')notFound();return <NotificationCenter preview/>;}
