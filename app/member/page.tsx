import type { Metadata } from 'next';
import Link from 'next/link';
import OneHeader from '@/components/one/HubHeader';
import s from './member.module.css';
import PayLoginForm from '@/components/account/PayLoginForm';
import { payAuthReady } from '@/lib/auth/hub-session-server';

export const metadata: Metadata = {
  title: '회원가입·로그인 안내 | BNI Hub',
  description: 'BNI Pay 계정이 있다면 로그인하고, 처음이라면 회원가입과 멤버십 가입 절차를 확인하세요.',
};

export const dynamic = 'force-dynamic';

export default function MemberGuidePage() {
  return <div className={s.page}>
    <a className={s.skip} href="#member-guide">회원가입·로그인 안내로 바로가기</a>
    <OneHeader />
    <main className={s.main} id="member-guide">
      <Link href="/" className={s.back}><span aria-hidden="true">←</span> Hub로 돌아가기</Link>
      <div className={s.heading}>
        <p className={s.eyebrow}>함께하는 비즈니스의 시작</p>
        <h1>회원가입<span>·</span>로그인</h1>
        <p>BNI Pay에서 계정과 멤버십을 관리하세요.<br />나에게 맞는 방법으로 시작해 주세요.</p>
      </div>
      <div className={s.options}>
        <section className={`${s.option} ${s.existing}`} aria-labelledby="member-login-title">
          <span className={s.icon} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg></span>
          <p className={s.kicker}>이미 BNI Pay 계정이 있다면</p>
          <h2 id="member-login-title">멤버 로그인</h2>
          <p className={s.description}>가입할 때 사용한 이메일과 비밀번호로<br />BNI Pay에 로그인해 주세요.</p>
          {payAuthReady() ? <PayLoginForm /> : <a href="https://pay.bnikorea.com/login" className={`${s.action} ${s.primary}`}>BNI Pay 로그인 <span aria-hidden="true">↗</span></a>}
          <p className={s.hint}>기존 계정이 있다면 다시 가입하지 않아도 됩니다.</p>
        </section>
        <section className={s.option} aria-labelledby="member-signup-title">
          <span className={s.icon} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="9" cy="8" r="3.5" /><path d="M2 21v-2a7 7 0 0 1 14 0v2M19 7v6m-3-3h6" /></svg></span>
          <p className={s.kicker}>BNI Pay가 처음이라면</p>
          <h2 id="member-signup-title">회원가입</h2>
          <p className={s.description}>BNI Pay에서 계정을 만들고,<br />멤버십 가입을 진행해 주세요.</p>
          <a href="https://pay.bnikorea.com/signup" className={s.action}>BNI Pay 회원가입 <span aria-hidden="true">↗</span></a>
          <p className={s.hint}>이름, 이메일, 연락처와 소속 챕터를 준비해 주세요.</p>
        </section>
      </div>
      <aside className={s.membership} aria-label="정식 멤버 등록 안내">
        <strong>회원가입과 정식 멤버 등록은 별도입니다.</strong>
        <p>멤버 전용 서비스는 지원서 제출과 결제가 완료된 정식 멤버를 대상으로 합니다.</p>
      </aside>
      <div className={s.visit}>
        <p>BNI가 처음이신가요? <span>챕터 방문으로 먼저 만나보세요.</span></p>
        <Link href="/#one-visit">챕터 방문 알아보기 <span aria-hidden="true">→</span></Link>
      </div>
    </main>
    <footer className={s.footer}><strong>BNI Hub</strong><span>첫 만남부터, 꾸준한 성장까지.</span></footer>
  </div>;
}
