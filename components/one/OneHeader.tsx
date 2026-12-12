'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { checkAppSession } from '@/lib/auth/app-resume';
import type { HubMemberProfile } from '@/lib/auth/hub-policy';
import { hubNavigation } from '@/lib/one/navigation';
import { loginFrom, servicePath } from '@/lib/auth/hub-destinations';
import InstallButton from '@/components/pwa/InstallButton';
import { TrainingTabs } from '@/components/training/TrainingHeading';
import s from './header.module.css';

const navigation = hubNavigation;
function Bell(){
  return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 5-1.2 5.3-2.4 7a1 1 0 0 0 .8 1.6h15.2a1 1 0 0 0 .8-1.6C19.2 14.3 18 14 18 9ZM10 20.5a2.5 2.5 0 0 0 4 0"/></svg>;
}

export default function OneHeader({ member = null, trial = false, separatePay = false, showInstall = false, onLogout }: { member?: HubMemberProfile | null; trial?: boolean; separatePay?:boolean; showInstall?: boolean; onLogout?: () => Promise<void> | void }) {
  const pathname=usePathname() || '/';
  const router=useRouter();
  const [resume,setResume]=useState<'idle'|'checking'|'unavailable'>('idle');
  const [recheck,setRecheck]=useState(0);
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

  useEffect(()=>{
    if(member||trial||onLogout||!showInstall||
      (!matchMedia('(display-mode: standalone)').matches&&!(navigator as Navigator&{standalone?:boolean}).standalone))return;
    if(pathname==='/member'&&new URLSearchParams(location.search).has('auth'))return;
    let controller:AbortController|undefined;
    const verify=async()=>{
      if(document.hidden){controller?.abort();return;}
      controller?.abort();
      const run=new AbortController();
      controller=run;
      setResume('checking');
      const state=await checkAppSession(run.signal);
      if(run.signal.aborted||state==='cancelled')return;
      setResume(state==='unavailable'?'unavailable':'idle');
      if(state==='active'){
        window.dispatchEvent(new Event('hub-session-restored'));
        router.refresh();
      }
    };
    void verify();
    document.addEventListener('visibilitychange',verify);
    window.addEventListener('online',verify);
    return ()=>{
      controller?.abort();
      document.removeEventListener('visibilitychange',verify);
      window.removeEventListener('online',verify);
    };
  },[member,trial,onLogout,showInstall,pathname,router,recheck]);

  useEffect(() => {
    setOpen(false);
    const restore=(e:PageTransitionEvent)=>{if(e.persisted)window.location.reload();};
    const changed=(e:StorageEvent)=>{if(e.key==='hub-session-change')window.location.reload();};
    window.addEventListener('pageshow',restore);
    window.addEventListener('storage',changed);
    return ()=>{window.removeEventListener('pageshow',restore);window.removeEventListener('storage',changed);};
  },[pathname]);

  useEffect(() => {
    if (!member || trial || onLogout) {setUnreadCount(null);return;}
    let controller:AbortController|undefined;
    let active=true;
    const refresh = async () => {
      if(!active||document.hidden)return;
      controller?.abort();
      const current=new AbortController();
      controller=current;
      try {
        const response = await fetch('/api/notifications?summary=1', {cache:'no-store',signal:current.signal});
        if(current.signal.aborted)return;
        if (!response.ok) { setUnreadCount(null); return; }
        const body = await response.json();
        if(current.signal.aborted)return;
        setUnreadCount(Number.isSafeInteger(body.unreadCount) && body.unreadCount>=0 ? body.unreadCount : null);
      } catch { if(!current.signal.aborted)setUnreadCount(null); }
    };
    void refresh();
    window.addEventListener('hub-notifications-changed',refresh);
    document.addEventListener('visibilitychange',refresh);
    return () => {active=false;controller?.abort();window.removeEventListener('hub-notifications-changed',refresh);document.removeEventListener('visibilitychange',refresh);};
  }, [member,trial,onLogout,pathname]);

  async function logout() {
    setLoggingOut(true); setLogoutMessage('');
    try {
      if(onLogout)await onLogout();
      else {
        const response=await fetch('/api/auth/logout',{method:'POST',cache:'no-store'});
        if(!response.ok)throw new Error('logout_failed');
        try{localStorage.setItem('hub-session-change',String(Date.now()));}catch{}
        window.location.replace('/');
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

  if(process.env.NODE_ENV==='development'&&pathname==='/member/preview'&&!onLogout)return null;
  const count=unreadCount&&unreadCount>0?unreadCount:0;
  return <header className={s.header} data-hub-nav="true">
    <a className={s.brand} href="/" aria-label="BNI 코리아 Hub 홈"><strong>BNI</strong><span>한국<br />HUB</span></a>
    <TrainingTabs />
    <div className={s.actions} ref={actions} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}>
      {member ? <a href="/account/settings" className={s.member} aria-label={memberName ? `${memberName} 대표님` : '대표님'}>
        <span className={s.avatar} aria-hidden="true">
          {member.photoUrl && failedPhoto !== member.photoUrl ?
            // The trusted profile may use a member-specific image host.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={member.photoUrl} alt="" width="38" height="38" referrerPolicy="no-referrer" onError={() => setFailedPhoto(member.photoUrl ?? null)} /> :
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>}
        </span>
        <span className={s.greeting}>{memberName && <strong title={memberName}>{memberName}</strong>}<span>대표님{trial?' · 개발용':''}</span></span>
      </a> : resume==='checking'?<span className={s.login} role="status">로그인 확인 중</span>
        : resume==='unavailable'?<button type="button" className={s.login} onClick={()=>setRecheck(v=>v+1)}>연결 재시도</button>
        : <a className={s.login} href={loginFrom(pathname)}>멤버 로그인</a>}
      <a className={s.actionIcon} href="/notifications" aria-label={count?'알림, 읽지 않은 알림 '+count+'개':'알림'} title="알림" aria-current={pathname==='/notifications'?'page':undefined}>
        <Bell />{count>0&&<span className={s.counter} aria-hidden="true">{count>9?'9+':count}</span>}
      </a>
      <a className={s.actionIcon} href="/orders" aria-label="내 주문" title="내 주문" aria-current={pathname==='/orders'?'page':undefined}>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 3.5h3l2.4 11a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.55L22 7H6"/><circle cx="10" cy="20" r="1.3" fill="currentColor" stroke="none"/><circle cx="18" cy="20" r="1.3" fill="currentColor" stroke="none"/>
        </svg>
      </a>
      <button
        type="button" ref={toggle} className={s.actionIcon} title="전체 메뉴"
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
          <Bell />
          <span>알림</span>{unreadCount!==null&&unreadCount>0&&<span className={s.unreadBadge} aria-label={`읽지 않은 알림 ${unreadCount}개`}>{unreadCount>99?'99+':unreadCount}</span>}<span className={s.chevron} aria-hidden="true">›</span>
        </a>
        <div className={s.menuScroll}>
          <ul>{navigation.map(item => <li key={item.href}>
            <a href={servicePath(item.href, !!member, trial)} onClick={() => setOpen(false)}>{item.label}{item.label==='BNI Pay'&&member&&<small className={s.payMode}>{trial?'개발용':separatePay?'별도 로그인':'통합 로그인'}</small>}<span aria-hidden="true">↗</span></a>
          </li>)}</ul>
          <a className={s.about} href="https://bnikorea.com/ko/index" onClick={()=>setOpen(false)}>BNI 코리아 소개 <span aria-hidden="true">↗</span></a>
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
