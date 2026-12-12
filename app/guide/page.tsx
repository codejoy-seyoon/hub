import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import HubHeader from '@/components/one/HubHeader';
import { isHubPwaEnabled } from '@/lib/pwa/config';
import { hubNavigation } from '@/lib/one/navigation';
import s from '@/components/pwa/pwa.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '전체 서비스 이용 안내 | BNI Hub' };
export default function GuidePage() {
  if (!isHubPwaEnabled()) notFound();
  return <><HubHeader /><main className={s.main}>
    <div className={s.hero}><p className={s.eyebrow}>BNI Pay에서 시작하는 연결</p><h1>하나의 Hub에서,<br />필요한 모든 서비스로.</h1><p>가입과 멤버십은 BNI Pay에서.<br />교육·자료·모임·공간은 Hub에서 찾아보세요.</p><a className={s.primary} href="/install">홈 화면에 BNI Hub 추가하기 <span aria-hidden="true">↓</span></a></div>
    <section className={s.catalog} aria-label="전체 서비스">
      {hubNavigation.map(item => <a key={item.label} href={item.href} target={item.href.startsWith('https://') ? '_blank' : undefined} rel={item.href.startsWith('https://') ? 'noopener noreferrer' : undefined}><h2>{item.label}<span aria-hidden="true">↗</span></h2><p>{item.description}</p>{item.href.startsWith('https://') && <small>서비스 사이트 · 새 창</small>}</a>)}
    </section>
    <section className={s.detail}><h2>처음 이용하시나요?</h2><p>BNI Pay에서 가입하고 멤버십 절차를 진행합니다. 정식 멤버 자격에 따른 Hub 공통 로그인 연결은 현재 준비 중이에요. <a href="/member">회원가입·로그인 안내 →</a></p><p>현재 별도 주소로 제공되는 서비스는 브라우저의 새 창에서 열립니다. 원래 Hub 화면으로 돌아오면 다른 서비스를 계속 찾을 수 있어요.</p><p>서비스별 공지·메시지를 모아 받는 통합 알림은 준비 중입니다. 홈 화면에 추가하는 것만으로 알림이 켜지지는 않아요.</p></section>
    <a className={s.back} href="/">Hub로 돌아가기 ↗</a>
  </main></>;
}
