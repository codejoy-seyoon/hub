'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

const top = [
  { name: '트레이닝', description: '배움을 비즈니스의 성장으로', action: '교육 홈', icon: 'school', href: '/training' },
  { name: '게시판', description: '소식과 경험을 함께 나누는 곳', action: '소식 보기', icon: 'forum', href: 'https://hub-bnikorea.com/Notice' },
  { name: '매거진', description: '연결이 만든 이야기와 인사이트', action: '이야기 읽기', icon: 'menu_book', href: 'https://hub-bnikorea.com/magazine' },
];
const bottom = [
  { name: '자료실', description: '오늘의 실천에 필요한 자료', action: '자료 찾기', icon: 'folder_open', href: 'https://cafe.naver.com/bnikoreaofficial' },
  { name: '공간 대관', description: '함께할 만남에 어울리는 공간', action: '공간 둘러보기', icon: 'location_on', href: '/reserve' },
  { name: '스토어', description: '멤버의 일상과 함께하는 물품', action: '굿즈 만나보기', icon: 'shopping_bag', href: 'https://store.bnikorea.com' },
];
function ServiceCard({ service }: { service: typeof top[number] }) {
  const content = <><span className="one-service-icon material-symbols-outlined" aria-hidden="true">{service.icon}</span><span><strong>{service.name}</strong><small>{service.description}</small></span><b>{service.action}</b></>;
  return service.href.startsWith('/') ? <Link className="one-network-service" href={service.href}>{content}</Link> : <a className="one-network-service" href={service.href}>{content}</a>;
}
export default function ServicePlatform() {
  const [notice, setNotice] = useState<{ title: string; copy: string } | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const showNotice = (title: string, copy: string) => { setNotice({ title, copy }); requestAnimationFrame(() => { noticeRef.current?.focus({ preventScroll: true }); noticeRef.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' }); }); };
  return <section className="one-platform" id="one-grow" aria-label="BNI Pay를 중심으로 연결된 멤버 서비스">
    <div className="one-platform-heading"><span className="one-kicker">BNI ONE · 함께하는 성장</span><h2>멤버의 성장을 돕는<br />모든 연결.</h2><p>배우고, 나누고, 실천하는 활동을<br />BNI ONE에서 이어가세요.</p></div>
    <div className="one-platform-network">
      <div className="one-network-row one-network-top" aria-label="배움과 소식">{top.map(service => <ServiceCard key={service.name} service={service} />)}</div>
      <div className="one-network-bus one-network-bus-top" aria-hidden="true"><span /><span /><span /></div>
      <div className="one-platform-center" id="one-join"><div className="one-platform-pay"><div className="one-platform-pay-copy"><span className="one-platform-pay-label">멤버십의 중심</span><h3>BNI <b>Pay</b></h3><p>좋은 만남을, 함께하는 비즈니스로.<br />가입부터 결제와 갱신까지 이어갑니다.</p></div><div className="one-platform-pay-actions"><a className="one-action" href="https://pay.bnikorea.com/">멤버십 시작하기</a><a className="one-platform-pay-link" href="https://pay.bnikorea.com/">나의 멤버십 확인</a></div></div>
        <div className="one-platform-welcome" id="one-welcome"><div><span>첫 활동을 준비하고 있나요?</span><strong>Welcome에서 차근차근 시작하세요.</strong></div><button onClick={() => showNotice('Welcome · 온보딩', '새 멤버를 위한 시작 가이드를 준비하고 있어요. 첫 교육과 미팅 준비는 소속 챕터의 안내를 확인해 주세요.')}>온보딩 시작하기</button></div>
      </div>
      <div className="one-network-bus one-network-bus-bottom" aria-hidden="true"><span /><span /><span /></div>
      <div className="one-network-row one-network-bottom" aria-label="실천과 활동">{bottom.map(service => <ServiceCard key={service.name} service={service} />)}</div>
    </div>
    <div className="one-platform-more"><p>연결을 더 넓게</p><div><a href="https://event.bnikorea.com"><span className="material-symbols-outlined" aria-hidden="true">groups</span>행사·컨퍼런스</a><a href="https://www.guardian-bnikorea.com"><span className="material-symbols-outlined" aria-hidden="true">flag</span>함께하는 챌린지</a><button onClick={() => showNotice('Stay', '만남과 휴식을 이어갈 Stay를 준비하고 있어요. 이용 안내가 열리면 이곳에서 만나보실 수 있습니다.')}><span className="material-symbols-outlined" aria-hidden="true">home</span>머무르는 Stay</button></div></div>
    {notice && <div className="one-inline-dialog" ref={noticeRef} tabIndex={-1} role="status"><h3>{notice.title}</h3><p>{notice.copy}</p><button className="one-close" onClick={() => setNotice(null)}>닫기</button></div>}
  </section>;
}
