import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import HubHeader from '@/components/one/HubHeader';
import InstallGuide from '@/components/pwa/InstallGuide';
import { isHubPwaEnabled } from '@/lib/pwa/config';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '홈 화면에 추가 | BNI Hub', description: 'BNI Hub를 휴대폰과 컴퓨터의 홈 화면에서 바로 열어 보세요.' };
export default function InstallPage() {
  if (!isHubPwaEnabled()) notFound();
  return <><HubHeader /><InstallGuide /></>;
}
