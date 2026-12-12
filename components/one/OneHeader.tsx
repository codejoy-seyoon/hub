'use client';

import { useEffect, useRef, useState } from 'react';
import type { HubMemberProfile } from '@/lib/auth/hub-policy';
import { hubNavigation } from '@/lib/one/navigation';
import { servicePath } from '@/lib/auth/hub-destinations';
import InstallButton from '@/components/pwa/InstallButton';
import s from './header.module.css';

const navigation = hubNavigation;

export default function OneHeader({ member = null, trial = false, separatePay = false, showInstall = false, onLogout }: { member?: HubMemberProfile | null; trial?: boolean; separatePay?:boolean; showInstall?: boolean; onLogout?: () => Promise<void> | void }) {
  const [open, setOpen] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const memberName = member?.name.trim();
  const actions = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  // Avoid losing a click between server HTML and client hydration on a cold load.
  useEffect(() => { setInteractive(true); }, []);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch('/api/notifications?summary=1', {cache:'no-store',signal:controller.signal});
        if (!response.ok) { setUnreadCount(null); return; }
        const body = await response.json();
        setUnreadCount(Number.isSafeInteger(body.unreadCount) && body.unreadCount>=0 ? body.unreadCount : null);
      } catch { if(!controller.signal.aborted)setUnreadCount(null); }
    };
    void refresh();
    window.addEventListener('hub-notifications-changed',refresh);
    return () => {controller.abort();window.removeEventListener('hub-notifications-changed',refresh);};
  }, [open]);

  async function logout() {
    setLoggingOut(true); setLogoutMessage('');
    try {
      if(onLogout)await onLogout();
      else {
        const response=await fetch('/api/auth/logout',{method:'POST',cache:'no-store'});
        if(!response.ok)throw new Error('logout_failed');
        window.location.assign('/');
      }
      setOpen(false); toggle.current?.focus();
    }
    catch { setLogoutMessage('로그아웃하지 못했어요. 다시 시도해 주세요.'); }
    finally { setLoggingOut(false); }
  }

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
        <span className={s.greeting}>{memberName && <strong title={memberName}>{memberName}</strong>}<span>대표님{trial?' · 개발용':''}</span></span>
      </div> : <a className={s.login} href="/member">멤버 로그인</a>}
      <button
        type="button" ref={toggle} className={s.toggle}
        aria-label={open ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
        aria-expanded={open} aria-controls="one-header-navigation"
        disabled={!interactive}
        onClick={() => { setLogoutMessage(''); setOpen(value => !value); }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
        </svg>
      </button>
      <nav id="one-header-navigation" className={s.menu} aria-label="주 메뉴" hidden={!open}>
        <a className={s.notification} href="/notifications" onClick={() => setOpen(false)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>
          <span>알림</span>{unreadCount!==null&&unreadCount>0&&<span className={s.unreadBadge} aria-label={`읽지 않은 알림 ${unreadCount}개`}>{unreadCount>99?'99+':unreadCount}</span>}<span className={s.chevron} aria-hidden="true">›</span>
        </a>
        <div className={s.menuScroll}>
          <ul>{navigation.map(item => <li key={item.href}>
            <a href={servicePath(item.href, !!member, trial)} onClick={() => setOpen(false)}>{item.label}{item.label==='BNI Pay'&&member&&<small className={s.payMode}>{trial?'개발용':separatePay?'별도 로그인':'통합 로그인'}</small>}<span aria-hidden="true">↗</span></a>
          </li>)}</ul>
          {showInstall && <><a className={s.install} href="/guide" onClick={() => setOpen(false)}>전체 서비스 이용 안내 <span aria-hidden="true">↗</span></a><InstallButton className={s.install} onClick={() => { setOpen(false); toggle.current?.focus(); }}>BNI Hub 설치하기 <span aria-hidden="true">↓</span></InstallButton></>}
        </div>
        <div className={s.accountActions}>
          <a href="/account/settings" onClick={() => setOpen(false)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="9" r="3" /><path d="M5.5 18a6.5 6.5 0 0 1 13 0" /></svg><span>계정 설정</span></a>
          {member && <button type="button" onClick={logout} disabled={loggingOut}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4H4v16h5M9 12h12m-5-5 5 5-5 5" /></svg><span>{loggingOut ? '로그아웃 중…' : '로그아웃'}</span></button>}
          {logoutMessage && <p className={s.logoutMessage} role="status">{logoutMessage}</p>}
        </div>
      </nav>
    </div>
  </header>;
}
