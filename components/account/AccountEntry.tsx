import Link from 'next/link';
import HubHeader from '@/components/one/HubHeader';
import s from './account.module.css';

export default function AccountEntry({ type }: { type: 'notifications' | 'settings' }) {
  const notifications = type === 'notifications';
  return <><HubHeader /><main className={s.main}>
    <Link href="/" className={s.back}>← Hub로 돌아가기</Link>
    <h1>{notifications ? '알림' : '계정 설정'}</h1>
    <p className={s.lead}>{notifications ? '구매와 예약, 교육과 멤버 소식을 한곳에서 확인하세요.' : 'BNI Pay 계정을 기준으로 회원정보와 서비스 이용을 이어갑니다.'}</p>
    <section className={s.panel}>
      <span className={s.symbol} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">{notifications ? <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /> : <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9" r="3" /><path d="M5.5 18a6.5 6.5 0 0 1 13 0" /></>}</svg></span>
      <h2>{notifications ? '알림센터를 준비하고 있어요.' : '회원정보는 BNI Pay에서 관리해 주세요.'}</h2>
      <p>{notifications ? '문자와 푸시로 받는 안내를 여기에서도 모아볼 수 있도록 준비 중입니다. 현재는 실제 알림 내역이 연결되어 있지 않아요.' : 'Hub에서의 회원정보 확인과 수정은 계정 연결 후 이용할 수 있어요. 지금은 BNI Pay에서 계정과 멤버십을 확인해 주세요.'}</p>
      <a className={s.action} href={notifications ? '/member' : 'https://pay.bnikorea.com/'}>{notifications ? '회원가입·로그인 안내' : 'BNI Pay로 이동'} <span aria-hidden="true">↗</span></a>
    </section>
  </main></>;
}
