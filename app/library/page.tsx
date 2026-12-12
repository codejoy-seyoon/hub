import type { Metadata } from 'next';
import LibraryAccessGate from '@/components/library/LibraryAccessGate';
import LibraryWorkspace from '@/components/library/LibraryWorkspace';
import { libraryContext } from '@/lib/library/server';
import { channelById, libraryAudience, canViewChannel } from '@/lib/library/model';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'BNI 코리아 자료실 | BNI Hub',
  description: '본사 공식 자료부터 지역 운영 사례와 멤버 노하우까지, 한곳에서 찾고 나눕니다.',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function LibraryPage({searchParams}:{searchParams:Promise<{channel?:string|string[]}>}) {
  const {access,actor,trial,binding,testing}=await libraryContext();
  if (access && !access.allowed) return <LibraryAccessGate access={access} previewAvailable={process.env.NODE_ENV==='development'} />;
  const {channel}=await searchParams;
  const target=typeof channel==='string'?channelById(channel):undefined;
  if(channel!==undefined&&!target)notFound();
  const verified=target&&libraryAudience(target)==='executive'&&access?.permissions.includes('hub.executive')
    ? target.id : undefined;
  const locked=target&&!canViewChannel(target,verified)?target.id:undefined;
  return <LibraryWorkspace key={(binding??'view')+(target?.id??'home')} memberName={actor?.name??access?.profile?.name}
    binding={binding} trial={trial} testing={testing}
    initialChannel={locked?undefined:target?.id} verifiedChannel={verified} lockedChannel={locked} />;
}
