'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { HUB_PWA_HOSTS } from '@/lib/pwa/config';
import InstallDialog from './InstallDialog';
import s from './pwa.module.css';

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
type InstallNavigator = Navigator & { install?: () => Promise<object> };
type PwaState = {
  enabled: boolean;
  installed: boolean; canInstall: boolean; ready: boolean; failed: boolean;
  install: () => Promise<'installed' | 'accepted' | 'dismissed' | 'manual' | 'failed'>;
  requestInstall: () => Promise<void>;
};
const PwaContext = createContext<PwaState>({ enabled: false, installed: false, canInstall: false, ready: false, failed: false, install: async () => 'manual', requestInstall: async () => {} });
export const useHubPwa = () => useContext(PwaContext);

export default function HubPwaProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prompt = useRef<InstallPrompt | null>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const acceptedUpdate = useRef(false);
  const [installDialog, setInstallDialog] = useState<string | null>(null);
  const installing = useRef(false);

  useEffect(() => {
    if (!HUB_PWA_HOSTS.includes(location.hostname) || !window.isSecureContext) return;
    let disposed = false;
    let registration: ServiceWorkerRegistration | undefined;
    const display = matchMedia('(display-mode: standalone)');
    const checkInstalled = () => setInstalled(display.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    const checkNetwork = () => setOffline(!navigator.onLine);
    const onPrompt = (event: Event) => { event.preventDefault(); prompt.current = event as InstallPrompt; setCanInstall(true); };
    const onInstalled = () => { setInstalled(true); setCanInstall(false); prompt.current = null; setInstallDialog(null); };
    const onController = () => { setWaiting(null); if (acceptedUpdate.current) location.reload(); };
    const checkWaiting = () => {
      if (disposed) return;
      const next = registration?.waiting;
      // The first install briefly passes through waiting too; it is not an update.
      setWaiting(navigator.serviceWorker.controller && next?.state === 'installed' ? next : null);
    };
    const trackInstall = () => {
      const worker = registration?.installing;
      worker?.addEventListener('statechange', checkWaiting);
    };
    const refresh = () => { if (!document.hidden && navigator.onLine) registration?.update().catch(() => {}); };
    checkInstalled(); checkNetwork();
    setCanInstall(typeof (navigator as InstallNavigator).install === 'function');
    display.addEventListener('change', checkInstalled);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', checkNetwork);
    window.addEventListener('offline', checkNetwork);
    document.addEventListener('visibilitychange', refresh);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', onController);
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).then(reg => {
        if (disposed) return;
        registration = reg;
        reg.addEventListener('updatefound', trackInstall);
        trackInstall(); checkWaiting();
        navigator.serviceWorker.ready.then(() => { if (!disposed) setReady(true); });
      }).catch(() => { if (!disposed) setFailed(true); });
    } else setFailed(true);
    return () => {
      disposed = true;
      display.removeEventListener('change', checkInstalled);
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', checkNetwork);
      window.removeEventListener('offline', checkNetwork);
      document.removeEventListener('visibilitychange', refresh);
      registration?.removeEventListener('updatefound', trackInstall);
      navigator.serviceWorker?.removeEventListener('controllerchange', onController);
    };
  }, []);

  async function install(): Promise<'installed' | 'accepted' | 'dismissed' | 'manual' | 'failed'> {
    // Web Install API can open the browser's own install dialog directly,
    // without waiting for the older beforeinstallprompt heuristic.
    const browser = navigator as InstallNavigator;
    if (typeof browser.install === 'function') {
      try {
        await browser.install();
        // Unlike legacy userChoice, this promise resolves after successful install.
        setInstalled(true); setCanInstall(false); setInstallDialog(null);
        return 'installed';
      } catch (error) {
        if(error instanceof DOMException && error.name === 'AbortError')return 'dismissed';
        setCanInstall(false);
        return 'failed';
      }
    }
    const event = prompt.current;
    if (!event) return 'manual';
    prompt.current = null; setCanInstall(false);
    try { await event.prompt(); return (await event.userChoice).outcome; }
    catch { return 'failed'; }
  }
  function applyUpdate() {
    if (!waiting) return;
    acceptedUpdate.current = true;
    setApplying(true);
    waiting.postMessage({ type: 'HUB_APPLY_UPDATE' });
  }
  async function requestInstall() {
    if (installed || installing.current) return;
    installing.current = true;
    const result = await install();
    installing.current = false;
    if (result === 'installed') return;
    if (result === 'accepted') setInstallDialog('설치를 요청했어요. 완료되면 홈 화면의 BNI Hub 아이콘을 눌러 주세요.');
    else if (result === 'dismissed') setInstallDialog('나중에 설치해도 괜찮아요. 웹에서 계속 이용할 수 있어요.');
    else if (result === 'failed') setInstallDialog('설치 창을 열지 못했어요. 아래 버튼으로 다시 시도해 주세요.');
    else setInstallDialog('');
  }
  return <PwaContext.Provider value={{ enabled: true, installed, canInstall, ready, failed, install, requestInstall }}>
    {children}
    {installDialog !== null && !installed && <InstallDialog message={installDialog} canInstall={canInstall} onInstall={requestInstall} onClose={() => setInstallDialog(null)} />}
    {pathname !== '/' && pathname !== '/training/schedule' && <nav className={s.serviceBar} aria-label="공통 서비스 안내"><a href="/">BNI Hub</a><a href="/guide">이용 안내</a></nav>}
    {(offline || waiting) && <aside className={s.notice} aria-label="앱 상태">
      <div role="status">{offline ? '인터넷 연결이 끊겼어요. 연결을 확인해 주세요.' : '새 버전이 준비됐어요. 작성 중인 내용을 저장한 뒤 적용해 주세요.'}</div>
      {waiting && !offline && <button type="button" disabled={applying} onClick={applyUpdate}>{applying ? '적용 중…' : '새 버전 적용'}</button>}
    </aside>}
  </PwaContext.Provider>;
}
