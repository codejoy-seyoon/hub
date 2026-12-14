'use client';
import { useEffect, useRef, useState } from 'react';
import { installPlatform, installationBrowserLink } from '@/lib/pwa/install-platform';
import s from './pwa.module.css';
type DialogOptions={onClose:()=>void} & (
  {push:true;message?:never;canInstall?:never;onInstall?:never} |
  {push?:false;message:string;canInstall:boolean;onInstall:()=>Promise<void>}
);
export default function InstallDialog({ message, canInstall, onInstall, onClose, push }: DialogOptions) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  const platform = typeof navigator === 'undefined' ? 'desktop' : installPlatform(navigator.userAgent, navigator.maxTouchPoints);
  const browserLink = typeof navigator === 'undefined' ? null : installationBrowserLink(navigator.userAgent,location.origin);
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    return () => { element?.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  async function copyLink() {
    try { await navigator.clipboard.writeText(location.origin+(push?'/notifications':'/install')); setCopied(true); }
    catch { setCopied(false); }
  }
  return <dialog ref={dialog} className={s.installDialog} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }} aria-labelledby="hub-install-title">
    <div className={s.dialogBody}>
      <button className={s.close} type="button" aria-label={push?'알림 안내 닫기':'설치 안내 닫기'} onClick={onClose}>×</button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.smallIcon} src="/pwa/icon-192.png" alt="" width="56" height="56" />
      <h2 id="hub-install-title">{push?'푸시 알림 켜기':'BNI Hub 설치하기'}</h2>
      {message ? <p role="status">{message}</p> : canInstall ? <p>아래 버튼을 누르면 설치창이 열려요.</p> : browserLink ? <>
        <p>설치할 수 있는 창으로 이어드릴게요.</p>
      </> : platform === 'ios' ? <>
        <p>Safari에서 차례로 눌러 주세요.</p>
        <ol className={s.quickSteps}><li><span>1</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 15V2m-4 4 4-4 4 4M7 10H4v12h16V10h-3"/></svg><strong>공유</strong></li><li><span>2</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M7 12h10"/></svg><strong>홈 화면에 추가</strong></li></ol>
        <p className={s.hint}>‘웹 앱으로 열기’가 보이면 켠 뒤 추가하세요.</p>
        {push&&<p>홈 화면의 <strong>BNI Hub</strong>를 열고 종 아이콘에서 <strong>푸시 알림 받기</strong>를 누른 뒤 허용하세요.</p>}
        {push&&/CriOS|FxiOS|EdgiOS|OPiOS/i.test(navigator.userAgent)&&<button type="button" className={s.primary} onClick={copyLink}>{copied?'링크를 복사했어요':'Safari에서 열 링크 복사'}</button>}
      </> : platform === 'in-app' ? <>
        <p>지금 앱 안에서는 설치창을 열 수 없어요.</p>
        <button type="button" className={s.primary} onClick={copyLink}>{copied ? '링크를 복사했어요' : 'Safari에서 열 링크 복사'}</button>
        <p className={s.hint}>복사한 링크를 Safari 주소창에 붙여 넣으세요.</p>
      </> : platform === 'mac-safari' ? <>
        <p>Safari의 공유 아이콘에서 Dock에 추가할 수 있어요.</p>
        <ol className={s.quickSteps}><li><span>1</span><strong>공유 ↑</strong></li><li><span>2</span><strong>Dock에 추가 ＋</strong></li></ol>
      </> : <>
        <p>이 창에서는 설치를 시작할 수 없어요.</p>
        <button type="button" className={s.primary} onClick={copyLink}>{copied ? '링크를 복사했어요' : '설치 링크 복사'}</button>
      </>}
      {canInstall && <button type="button" className={s.primary} onClick={onInstall}>{message?'설치 다시 시도':'설치하기'}</button>}
      {!canInstall&&browserLink&&<><a className={s.primary} href={browserLink.href}>설치할 브라우저 열기 <span aria-hidden="true">↗</span></a><p className={s.hint}>{browserLink.browser}로 열립니다.</p></>}
      <button type="button" className={s.textButton} onClick={onClose}>{push?'알림센터로 돌아가기':'웹에서 계속 이용하기'}</button>
    </div>
  </dialog>;
}
