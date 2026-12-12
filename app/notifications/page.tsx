import type { Metadata } from 'next';
import AccountEntry from '@/components/account/AccountEntry';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '알림 | BNI Hub', robots: { index: false, follow: false } };
export default function NotificationsPage() { return <AccountEntry type="notifications" />; }
