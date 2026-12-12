import Link from 'next/link';
import HubHeader from '@/components/one/HubHeader';
import { getHubViewer } from '@/lib/auth/hub-viewer';
import { servicePath } from '@/lib/auth/hub-destinations';
import s from './account.module.css';

export default async function AccountEntry({ type }: { type: 'notifications' | 'settings' }) {
  const notifications = type === 'notifications';
  const current = await getHubViewer();
  if (current && !notifications) return <><HubHeader /><main className={s.main}>
    <Link href="/" className={s.back}>← Hub로 돌아가기</Link>
    <h1>계정 설정</h1>
    <p className={s.lead}>{current.profile.name} 대표님, BNI Pay 계정으로 Hub에 로그인했어요.</p>
    <section className={s.panel}>
      <h2>내 서비스</h2>
      <p>{current.trial?'개발용 계정입니다. 같은 브라우저에서 개발용 Pay로 돌아갑니다.':current.separatePay?'BNI Pay 사이트는 별도로 로그인해 주세요.':'BNI Pay 통합 로그인으로 Hub를 이용 중입니다.'}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <a className={s.action} href="/notifications">알림센터</a>
        <a className={s.action} href="/orders">내 주문</a>
        <a className={s.action} href="/library">자료실</a>
        <a className={s.action} href={servicePath('https://pay.bnikorea.com/',true,current.trial)}>BNI Pay ↗</a>
      </div>
    </section>
  </main></>;
  return <><HubHeader /><main className={s.main}>
    <Link href="/" className={s.back}>← Hub로 돌아가기</Link>
    <h1>{notifications ? '알림' : '계정 설정'}</h1>
    <p className={s.lead}>{notifications ? '구매와 예약, 교육과 멤버 소식을 한곳에서 확인하세요.' : 'BNI Pay 계정을 기준으로 회원정보와 서비스 이용을 이어갑니다.'}</p>
    <section className={s.panel}>
      <span className={s.symbol} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">{notifications ? <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /> : <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9" r="3" /><path d="M5.5 18a6.5 6.5 0 0 1 13 0" /></>}</svg></span>
      <h2>BNI Pay 계정으로 로그인해 주세요.</h2>
      <p>로그인하면 내 계정에 연결된 서비스를 확인할 수 있어요.</p>
      <a className={s.action} href={notifications ? '/member' : '/member?to=settings'}>회원가입·로그인 안내 <span aria-hidden="true">↗</span></a>
    </section>
  </main></>;
}
