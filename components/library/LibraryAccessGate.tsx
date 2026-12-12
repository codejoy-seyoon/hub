'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { HubAccess } from '@/lib/auth/hub-policy';
import s from './LibraryAccessGate.module.css';

export default function LibraryAccessGate({ access, previewAvailable = false, onClose, previewMode = false }: {
  access: HubAccess;
  previewAvailable?: boolean;
  onClose?: () => void;
  previewMode?: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const reason = access.allowed ? null : access.reason;
  const needsLogin = reason === 'login_required' || reason === 'session_expired';
  const needsMembership = ['membership_revoked', 'account_inactive', 'application_required', 'payment_required', 'membership_pending', 'permission_required'].includes(reason || '');
  const title = needsLogin ? '멤버로 로그인해 주세요' : needsMembership ? '멤버 자격을 확인해 주세요' : '멤버 자격 확인이 필요해요';
  const message = needsLogin ? 'BNI Pay 계정으로 로그인하면 자료실을 이용할 수 있습니다.'
    : needsMembership ? '자료실은 현재 활동 중인 정식 멤버를 위한 공간입니다. BNI Pay에서 멤버십 상태를 확인해 주세요.'
    : reason === 'integration_unavailable' ? '로그인되어 있습니다. 현역 멤버 명단과 계정이 연결되면 자료실이 열립니다. 계속 열리지 않으면 본부에 문의해 주세요.'
    : '잠시 후 다시 시도해 주세요. 확인이 완료되기 전에는 자료를 열 수 없습니다.';
  const close = () => onClose ? onClose() : router.push('/');

  useEffect(() => {
    const panel = dialog.current;
    if (panel && !panel.open) panel.showModal();
  }, []);

  return <div className={s.page}>
    <header><Link href="/" className={s.brand}><strong>BNI</strong><span>Library</span></Link><Link href="/">BNI Hub로 ↗</Link></header>
    <dialog ref={dialog} className={s.dialog} aria-labelledby="library-access-title" aria-describedby="library-access-description" onCancel={event => { event.preventDefault(); close(); }}>
      <button className={s.close} aria-label="안내 닫기" onClick={close}>×</button>
      <span className={`material-symbols-outlined ${s.lock}`} aria-hidden="true">{needsLogin ? 'lock' : needsMembership ? 'verified_user' : 'info'}</span>
      <p className={s.eyebrow}>BNI 코리아 자료실</p>
      <h1 id="library-access-title">{title}</h1>
      <p id="library-access-description" className={s.intro}>{message}</p>
      <a href={needsLogin ? '/member?to=library' : needsMembership ? 'https://pay.bnikorea.com/' : '/library'} className={s.pay}>{needsLogin ? 'BNI Pay로 로그인' : needsMembership ? '멤버십 확인하기' : '다시 확인하기'} <span aria-hidden="true">↗</span></a>
      <button className={s.back} onClick={close}>{previewMode ? '멤버 화면으로 돌아가기' : 'Hub로 돌아가기'}</button>
      {previewMode && <p className={s.note}>디자인 검토용 화면입니다. 실제 로그인 상태는 바뀌지 않습니다.</p>}
      {previewAvailable && <aside className={s.preview}><p>실제 회원 자료가 없는 예시 화면입니다.</p><Link href="/library/preview">자료실 디자인 미리보기 →</Link></aside>}
    </dialog>
  </div>;
}
