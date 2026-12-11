import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import MemberHeaderPreview from '@/components/one/MemberHeaderPreview';

export const metadata: Metadata = { title: '멤버 인사 미리보기 | BNI Hub', robots: { index: false, follow: false } };

export default function MemberPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <MemberHeaderPreview />;
}
