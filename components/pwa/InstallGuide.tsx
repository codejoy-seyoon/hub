'use client';
import { useHubPwa } from './HubPwaProvider';
import InstallButton from './InstallButton';
import s from './pwa.module.css';
export default function InstallGuide() {
  const { installed } = useHubPwa();
  return <main className={`${s.main} ${s.installPage}`}><div className={s.hero}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/pwa/icon-192.png" width="88" height="88" alt="BNI Hub 앱 아이콘" className={s.icon} />
    <h1>BNI Hub</h1><p>필요한 서비스를, 홈 화면에서 바로.</p>
    {installed ? <><p className={s.installed}>BNI Hub가 설치되어 있어요.</p><a className={s.primary} href="/">Hub 열기</a></> : <InstallButton className={s.primary} />}
    <a className={s.back} href="/">웹에서 이용하기 →</a>
  </div></main>;
}
