import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import HubHeader from '@/components/one/HubHeader';
import { isHubPwaEnabled } from '@/lib/pwa/config';
import { hubNavigation } from '@/lib/one/navigation';
import { getHubViewer } from '@/lib/auth/hub-viewer';
import { servicePath } from '@/lib/auth/hub-destinations';
import s from '@/components/pwa/pwa.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '전체 서비스 이용 안내 | BNI Hub' };
export default async function GuidePage() {
  if (!isHubPwaEnabled()) notFound();
  const viewer=await getHubViewer();
  const signedIn = !!viewer;
  const links = hubNavigation.map(item => ({ ...item, href: servicePath(item.href, signedIn, viewer?.trial) }));
  return <><HubHeader /><main className={s.main}>
    <div className={s.hero}><p className={s.eyebrow}>BNI Pay에서 시작하는 연결</p><h1>하나의 Hub에서,<br />필요한 모든 서비스로.</h1><p>가입과 멤버십은 BNI Pay에서.<br />교육·자료·모임·공간은 Hub에서 찾아보세요.</p><a className={s.primary} href="/install">홈 화면에 BNI Hub 추가하기 <span aria-hidden="true">↓</span></a></div>
    <section className={s.catalog} aria-label="전체 서비스">
      {links.map(item => <a key={item.label} href={item.href} target={item.href.startsWith('https://') ? '_blank' : undefined} rel={item.href.startsWith('https://') ? 'noopener noreferrer' : undefined}><h2>{item.label}<span aria-hidden="true">↗</span></h2><p>{item.label==='BNI Pay'&&viewer?.separatePay?'BNI Pay 사이트에서 별도 로그인':item.description}</p>{item.href.startsWith('https://') && <small>서비스 사이트 · 새 창</small>}</a>)}
    </section>
    <section className={s.detail}><h2>{signedIn ? '내 계정' : '처음 이용하시나요?'}</h2>
      {signedIn ? <p><a href="/account/settings">계정 설정</a> · <a href="/notifications">알림센터</a> · <a href="/orders">내 주문</a></p>
        : <p>BNI Pay에서 가입하고 멤버십 절차를 진행합니다. <a href="/member">회원가입·로그인 안내 →</a></p>}
      <p>멤버 전용 자료는 현재 멤버십과 역할에 따라 열립니다. 별도 사이트는 새 창에서 열립니다.</p></section>
    <a className={s.back} href="/">Hub로 돌아가기 ↗</a>
  </main></>;
}
