import type { Metadata } from 'next';
import LibraryAccessGate from '@/components/library/LibraryAccessGate';
import LibraryWorkspace from '@/components/library/LibraryWorkspace';
import { getHubAccess } from '@/lib/auth/hub-access';

export const metadata: Metadata = {
  title: 'BNI 코리아 자료실 | BNI ONE',
  description: '본사 공식 자료부터 지역 운영 사례와 멤버 노하우까지, 한곳에서 찾고 나눕니다.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function LibraryPage() {
  const access = await getHubAccess();
  // Only a verified current membership opens the workspace. Until the protected
  // repository is connected, this mode is empty and read-only (no demo storage).
  if (access.allowed) return <LibraryWorkspace />;
  return <LibraryAccessGate access={access} previewAvailable={process.env.NODE_ENV === 'development'} />;
}
