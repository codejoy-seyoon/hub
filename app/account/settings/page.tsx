import type { Metadata } from 'next';
import AccountEntry from '@/components/account/AccountEntry';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '계정 설정 | BNI Hub', robots: { index: false, follow: false } };
export default function AccountSettingsPage() { return <AccountEntry type="settings" />; }
