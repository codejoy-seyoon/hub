'use client';

import { useState } from 'react';
import LibraryAccessGate from './LibraryAccessGate';
import LibraryWorkspace from './LibraryWorkspace';
import s from './LibraryAccessGate.module.css';

// This component is reachable only through the development-only preview route.
// Selecting a screen never creates a login session or grants a real permission.
export default function LibraryPreview() {
  const [screen, setScreen] = useState<'member' | 'guest' | 'inactive'>('member');
  return <>
    <nav className={s.previewControls} aria-label="자료실 화면 상태 미리보기">
      <span>디자인 검토</span>
      <button aria-pressed={screen === 'member'} onClick={() => setScreen('member')}>멤버 화면</button>
      <button aria-pressed={screen === 'guest'} onClick={() => setScreen('guest')}>비로그인 화면</button>
      <button aria-pressed={screen === 'inactive'} onClick={() => setScreen('inactive')}>자격 확인 화면</button>
    </nav>
    {screen === 'member' ? <LibraryWorkspace preview /> : <LibraryAccessGate
      access={{ allowed: false, reason: screen === 'guest' ? 'login_required' : 'membership_revoked', permissions: [] }}
      onClose={() => setScreen('member')}
      previewMode
    />}
  </>;
}
