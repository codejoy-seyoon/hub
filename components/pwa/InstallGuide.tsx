'use client';

import { useState } from 'react';
import { useHubPwa } from './HubPwaProvider';
import s from './pwa.module.css';

export default function InstallGuide() {
  const { installed, canInstall, ready, failed, install } = useHubPwa();
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  async function onInstall() {
    setBusy(true);
    const result = await install();
    setFeedback({ accepted: '설치를 요청했어요. 설치가 끝나면 홈 화면이나 앱 목록에서 BNI Hub를 열어 주세요.', dismissed: '나중에 설치해도 괜찮아요. 웹에서 계속 이용할 수 있어요.', manual: '아래에서 사용 중인 기기의 설치 방법을 확인해 주세요.', failed: '설치 창을 열지 못했어요. 브라우저 메뉴의 설치 기능을 이용해 주세요.' }[result]);
    setBusy(false);
  }
  return <main className={s.main}>
    <div className={s.hero}>
      {/* Local, pre-generated application icon. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pwa/icon-192.png" width="88" height="88" alt="BNI Hub 앱 아이콘" className={s.icon} />
      <p className={s.eyebrow}>연결을 더 가까이</p>
      <h1>BNI Hub를<br />홈 화면에서 만나세요.</h1>
      <p>아이콘을 한 번 누르면, 필요한 멤버 서비스가 한곳에.<br />앱스토어 방문 없이 지금 쓰는 브라우저에서 추가할 수 있어요.</p>
      {installed ? <p className={s.installed}>앱 화면으로 이용 중이에요.</p> : canInstall ?
        <button className={s.primary} type="button" disabled={busy} onClick={onInstall}>{busy ? '설치 창 여는 중…' : 'BNI Hub 설치하기'} <span aria-hidden="true">↓</span></button> :
        <a className={s.primary} href="#install-steps">내 기기의 설치 방법 보기 <span aria-hidden="true">↓</span></a>}
      <p className={s.feedback} role="status">{feedback || (failed ? '이 브라우저에서 설치 준비를 완료하지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.' : ready ? '설치하지 않아도 웹에서 그대로 이용할 수 있어요.' : '아래 안내에 따라 홈 화면에 추가해 보세요.')}</p>
    </div>
    <section id="install-steps" className={s.steps} aria-label="기기별 설치 방법">
      <article><span className={s.tag}>iPhone · iPad</span><h2>Safari에서 추가하기</h2><ol><li>BNI Hub를 Safari로 엽니다.</li><li>브라우저의 <strong>공유</strong> 버튼을 누릅니다.</li><li><strong>홈 화면에 추가</strong>를 선택하고 추가합니다.</li></ol><p>앱으로 열기 옵션이 보이면 켜 주세요. 카카오톡 안에서 열었다면 먼저 Safari로 이동해 주세요.</p></article>
      <article><span className={s.tag}>Android · 컴퓨터</span><h2>브라우저에서 설치하기</h2><ol><li>Chrome 또는 Edge로 BNI Hub를 엽니다.</li><li><strong>설치하기</strong> 버튼이나 브라우저 메뉴를 누릅니다.</li><li><strong>앱 설치</strong> 또는 <strong>홈 화면에 추가</strong>를 선택합니다.</li></ol><p>설치 메뉴의 이름과 위치는 기기·브라우저에 따라 조금 다를 수 있어요.</p></article>
    </section>
    <div className={s.detail}><h2>추가한 뒤에는 이렇게 이용하세요.</h2><p>홈 화면의 BNI Hub 아이콘으로 열면 서비스를 더 빠르게 찾을 수 있어요. 자료 열람·로그인·결제에는 인터넷 연결이 필요합니다.</p><p>설치는 회원가입이나 로그인을 대신하지 않아요. 멤버 전용 서비스는 회원 확인 후 이용하게 됩니다.</p><p>모바일 공지·메시지 푸시 알림은 별도로 준비 중입니다.</p></div>
    <a className={s.back} href="/guide">전체 서비스 이용 안내 <span aria-hidden="true">↗</span></a>
  </main>;
}
