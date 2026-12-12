'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import directory from '@/lib/one/service-directory.json';
import { servicePath } from '@/lib/auth/hub-destinations';

function ServiceCardContent({ service }: { service: typeof directory[number] }) {
  return <>
    {service.id === 'training' && <span className="one-training-art" aria-hidden="true"><span /><span /><span /></span>}
    {service.image && /* Existing local product photography, shared with the design preview. */
      // eslint-disable-next-line @next/next/no-img-element
      <img className="one-service-photo" src={service.image} alt="" loading="lazy" />}
    <span className="one-service-copy">
      <span className="one-service-label">{!service.headline && <span className="material-symbols-outlined" aria-hidden="true">{service.icon}</span>}<strong className="one-service-title">{service.name}</strong></span>
      {service.headline && <span className="one-service-headline">{service.headline}</span>}
      <span className="one-service-description">{service.description}</span>
    </span>
    {service.href ? <span className="one-service-arrow" aria-hidden="true">↗</span> : <span className="one-service-status">준비 중</span>}
  </>;
}

export default function ActivityLounge({ signedIn = false, trial = false, separatePay = false }: { signedIn?: boolean; trial?: boolean; separatePay?:boolean }) {
  const payHome=servicePath('https://pay.bnikorea.com/',signedIn,trial);
  const [stage, setStage] = useState<'start' | 'grow'>('start');
  const [notice, setNotice] = useState<{ title: string; copy: string } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const showNotice = (title: string, copy: string) => { setNotice({ title, copy }); requestAnimationFrame(() => noticeRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' })); };
  const starting = stage === 'start';
  return <section className="light-lounge-section" id="one-grow" aria-label="멤버십 패스와 활동 라운지">
    <div className="light-section-heading"><div><span className="one-kicker">BNI ONE · MEMBER EXPERIENCE</span><h2>멤버의 성장을 돕는<br />모든 연결.</h2></div><p>하나의 멤버십에서 시작되는,<br />더 넓은 가능성.</p></div>
    <div className="light-lounge-grid">
      <div className="light-pass" id="one-join"><div className="light-pass-top"><span>MEMBERSHIP</span><span>{trial?'개발용 Pay':separatePay?'Pay 별도 로그인':'BNI KOREA'}</span></div><div className="light-pass-name"><h3>BNI <b>Pay</b></h3><p>좋은 만남을<br />함께하는 비즈니스로.</p></div><div className="light-pass-bottom"><p>가입부터 결제와 갱신까지,<br />나의 멤버십이 이어지는 곳.</p><a className="one-action" href={payHome}>멤버십 시작하기 <span aria-hidden="true">→</span></a><a className="light-pass-link" id="one-renew" href={payHome}>멤버십 확인·갱신</a></div></div>
      <div className="light-activity" id="one-welcome">
        <div className="light-stage-tabs" aria-label="나의 활동 단계"><button type="button" aria-pressed={starting} onClick={() => { setStage('start'); setNotice(null); }}>처음 시작해요</button><button type="button" aria-pressed={!starting} onClick={() => { setStage('grow'); setNotice(null); }}>성장하고 싶어요</button></div>
        <div className="light-next" aria-live="polite"><span className="light-next-label">나의 다음 활동 · {starting ? 'WELCOME' : 'TRAINING'}</span><h3>{starting ? <>첫 만남이,<br />좋은 시작이 되도록.</> : <>배운 만큼,<br />연결의 폭도 넓게.</>}</h3><p>{starting ? <>BNI를 알아가고 첫 미팅을 준비하세요.<br />새로운 멤버의 시작을 함께합니다.</> : <>지금 필요한 교육을 찾고,<br />배운 내용을 다음 만남에서 실천하세요.</>}</p>{starting ? <a className="light-next-primary" href="https://welcome-bnikorea.com">첫 활동 준비하기 <span aria-hidden="true">→</span></a> : <Link className="light-next-primary" href="/training">나에게 맞는 교육 찾기 <span aria-hidden="true">→</span></Link>}</div>
        <div className="light-related"><div><small>{starting ? '준비가 되었다면' : '배움을 실천으로'}</small>{starting ? <Link href="/training">첫 교육 찾아보기 <span aria-hidden="true">↗</span></Link> : <a href="/library">실천 자료 찾아보기 <span aria-hidden="true">↗</span></a>}</div><div><small>{starting ? '곁에 두면 좋은' : '새로운 연결로'}</small><a href={starting ? '/library' : servicePath('https://event.bnikorea.com', signedIn)}>{starting ? '멤버 자료 살펴보기' : '함께할 행사 찾기'} <span aria-hidden="true">↗</span></a></div></div>
      </div>
    </div>
    <div className="light-directory one-service-directory"><h3>연결을 더 넓게</h3><div className="one-service-grid">{directory.map(service => {
      const cardClass = `one-service-card one-service-card--${service.id}${service.headline ? ' one-service-card--feature' : ''}`;
      const href = service.href && servicePath(service.href, signedIn, trial);
      return !href ? <button key={service.id} type="button" className={cardClass} aria-label={`${service.name} 이용 안내`} onClick={() => showNotice(service.name, service.notice || service.description)}><ServiceCardContent service={service} /></button> : href.startsWith('/') ? <Link key={service.id} className={cardClass} href={href} aria-label={`${service.name} 바로가기`}><ServiceCardContent service={service} /></Link> : <a key={service.id} className={cardClass} href={href} aria-label={`${service.name} 바로가기`}><ServiceCardContent service={service} /></a>;
    })}</div></div>
    {notice && <div className="one-inline-dialog" ref={noticeRef} role="status"><h3>{notice.title}</h3><p>{notice.copy}</p><button className="one-close" onClick={() => setNotice(null)}>닫기</button></div>}
  </section>;
}
