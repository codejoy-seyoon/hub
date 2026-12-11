'use client';

import { useEffect, useRef, useState } from 'react';
import type { HubMemberProfile } from '@/lib/auth/hub-policy';
import s from './header.module.css';

const navigation = [
  { label: 'BNI Pay', href: 'https://pay.bnikorea.com/' },
  { label: '스토어', href: 'https://store.bnikorea.com' },
  { label: '챕터 방문 신청', href: '/#one-visit' },
  { label: '온보딩', href: 'https://welcome-bnikorea.com' },
  { label: '트레이닝', href: '/training' },
  { label: '자료실', href: process.env.NODE_ENV === 'development' ? '/library/preview' : '/library' },
  { label: '게시판', href: 'https://hub-bnikorea.com/Notice' },
  { label: '이벤트', href: 'https://event.bnikorea.com' },
  { label: '스페이스', href: '/spaces' },
  { label: '스테이', href: 'https://kissamoon.coachingtown.com' },
  { label: '챌린지', href: 'https://www.guardian-bnikorea.com' },
  { label: '매거진', href: 'https://hub-bnikorea.com/magazine' },
];

export default function OneHeader({ member = null }: { member?: HubMemberProfile | null }) {
  const [open, setOpen] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const memberName = member?.name.trim();
  const actions = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!actions.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return <header className={s.header}>
    <a className={s.brand} href="/" aria-label="BNI 코리아 Hub 홈"><strong>BNI</strong><span>한국<br />HUB</span></a>
    <div className={s.actions} ref={actions} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
      {member ? <div className={s.member} aria-label={memberName ? `${memberName} 대표님` : '대표님'}>
        <span className={s.avatar} aria-hidden="true">
          {member.photoUrl && failedPhoto !== member.photoUrl ?
            // The trusted profile may use a member-specific image host.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={member.photoUrl} alt="" width="38" height="38" referrerPolicy="no-referrer" onError={() => setFailedPhoto(member.photoUrl ?? null)} /> :
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>}
        </span>
        <span className={s.greeting}>{memberName && <strong title={memberName}>{memberName}</strong>}<span>대표님</span></span>
      </div> : <a className={s.login} href="/member">멤버 로그인</a>}
      <button
        type="button" ref={toggle} className={s.toggle}
        aria-label={open ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
        aria-expanded={open} aria-controls="one-header-navigation"
        onClick={() => setOpen(value => !value)}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
        </svg>
      </button>
      <nav id="one-header-navigation" className={s.menu} aria-label="주 메뉴" hidden={!open}>
        <ul>{navigation.map(item => <li key={item.href}>
          <a href={item.href} onClick={() => setOpen(false)}>{item.label}<span aria-hidden="true">↗</span></a>
        </li>)}</ul>
      </nav>
    </div>
  </header>;
}
