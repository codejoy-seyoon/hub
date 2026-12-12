'use client';

import { useState } from 'react';
import OneHeader from './OneHeader';
import s from '@/app/member/member.module.css';

const photoUrl = 'https://stats.bnikorea.com/entry-assets/entrepreneur-generated-v1.png';

export default function MemberHeaderPreview() {
  const [mode, setMode] = useState<'member' | 'no-photo' | 'guest'>('member');
  const [name, setName] = useState('김민서');
  const [notice, setNotice] = useState('');
  return <div className={s.page}>
    <OneHeader member={mode === 'guest' ? null : { name, photoUrl: mode === 'member' ? photoUrl : null }} showInstall onLogout={() => { setMode('guest'); setNotice('미리보기에서 비로그인 화면으로 전환했습니다. 실제 BNI Pay 계정은 변경하지 않았습니다.'); }} />
    <main className={s.main}>
      <a className={s.back} href="/">← Hub로 돌아가기</a>
      <div className={s.heading}>
        <p className={s.eyebrow}>개발 전용 미리보기</p>
        <h1>멤버 인사와 계정 메뉴</h1>
        <p>사진과 이름은 디자인 확인용 예시입니다.<br />실제 로그인이나 회원 권한은 변경하지 않습니다.</p>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {([['member', '사진 있는 멤버'], ['no-photo', '사진 없는 멤버'], ['guest', '비로그인']] as const).map(([value, label]) =>
          <button key={value} type="button" className={`${s.action} ${mode === value ? s.primary : ''}`} aria-pressed={mode === value} onClick={() => { setMode(value); setNotice(''); }}>{label}</button>)}
      </div>
      {notice && <p role="status" className={s.description}>{notice}</p>}
      <label style={{ display: 'grid', gap: 8, marginTop: 24, maxWidth: 340 }}>표시 이름
        <input value={name} maxLength={80} onChange={event => setName(event.target.value)} style={{ minHeight: 44, padding: '10px 14px', border: '1px solid #dfc5cb', borderRadius: 7 }} />
      </label>
    </main>
  </div>;
}
