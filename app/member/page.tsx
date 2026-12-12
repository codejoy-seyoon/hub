import type { Metadata } from 'next';
import Link from 'next/link';
import OneHeader from '@/components/one/HubHeader';
import s from './member.module.css';
import PayLoginForm from '@/components/account/PayLoginForm';
import { payAuthReady } from '@/lib/auth/hub-session-server';
import { getHubViewer } from '@/lib/auth/hub-viewer';
import { payOAuthConfig } from '@/lib/auth/pay-oauth';
import { afterLogin, destinationKey, servicePath } from '@/lib/auth/hub-destinations';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: '회원가입·로그인 안내 | BNI Hub',
  description: 'BNI Pay 계정이 있다면 로그인하고, 처음이라면 회원가입과 멤버십 가입 절차를 확인하세요.',
};

export const dynamic = 'force-dynamic';

export default async function MemberGuidePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const {to,auth}=await searchParams;
  const destination=destinationKey(to??'hub');
  const current=await getHubViewer();
  const ready=payAuthReady();
  const oauth=ready?payOAuthConfig():null;
  if(oauth?.trial && (auth==='separate'||(auth==='trial'&&current&&!current.trial))){
    return <div className={s.page}><main className={s.main}>
      <Link href="/" className={s.back}>← Hub로 돌아가기</Link>
      <section className={s.option}>
        <p className={s.eyebrow}>통합 로그인 시험</p>
        <h1>실제 Pay 계정으로 Hub를 이용 중이에요</h1>
        <p className={s.description}>계정을 구분하기 위해 개발용 로그인 시험은 다른 브라우저나 시크릿 창에서 진행해 주세요. 현재 로그인은 유지됩니다.</p>
        <Link className={`${s.action} ${s.primary}`} href="/">Hub로 돌아가기 →</Link>
      </section>
    </main></div>;
  }
  const trial=oauth?.trial && (auth==='trial'||auth==='failed'||auth==='verified');
  const failed=auth==='failed'||auth==='mismatch'||auth==='verified';
  if(current && !failed && (!trial||current.trial))redirect(trial?'/':servicePath(afterLogin(destination),true,current.trial));
  if(trial || failed) return <div className={s.page}><OneHeader /><main className={s.main}>
    <Link href="/" className={s.back}>← Hub로 돌아가기</Link>
    <section className={s.option}>
      <h1>{failed ? '계정 연결을 완료하지 못했어요' : 'BNI Pay 통합 로그인 시험'}</h1>
      <p className={s.description}>{auth==='mismatch' ? '두 계정이 달라 기존 Hub 계정을 유지했습니다. 같은 계정으로 다시 시도해 주세요.' :
        trial && !failed ? '개발용 Pay에서 한 번 로그인하면 Hub로 돌아옵니다. 오른쪽 위 메뉴에서 BNI Pay를 다시 열어 주세요. 실제 주문과 회원 정보는 연결되지 않습니다.' : '인증 시간이 지났거나 연결을 확인할 수 없습니다. 다시 시도해 주세요.'}</p>
      {oauth && <form action={`/api/auth/pay/start?to=${destination}`} method="post">
        <button className={`${s.action} ${s.primary}`}>{trial?'개발용 Pay 로그인':'BNI Pay로 다시 연결'}</button>
      </form>}
    </section>
  </main></div>;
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
          <p className={s.description}>{oauth&&!oauth.trial?'BNI Pay에서 로그인한 뒤 선택한 서비스로 돌아옵니다.':'BNI Pay 계정으로 Hub에 로그인합니다.'}</p>
          {oauth && !oauth.trial ? <form action={`/api/auth/pay/start?to=${destination}`} method="post">
            <button className={`${s.action} ${s.primary}`}>BNI Pay 계정으로 로그인</button>
          </form> : ready ? <PayLoginForm destination={destination} /> : <p role="alert" className={s.hint}>지금은 Hub 로그인을 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.</p>}
          {ready&&<p className={s.hint}>{oauth&&!oauth.trial?'기존 계정으로 이용할 수 있습니다.':'Hub 안에서는 로그인이 유지됩니다. BNI Pay 사이트는 별도로 로그인해 주세요.'}</p>}
          {oauth?.trial&&<p className={s.hint}><a href={`/member?auth=trial&to=${destination}`}>개발용 통합 로그인 시험 →</a></p>}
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
