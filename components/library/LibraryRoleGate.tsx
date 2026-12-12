'use client';

import { useEffect, useRef } from 'react';
import { channelById, libraryAudience } from '@/lib/library/model';
import s from './LibraryAccessGate.module.css';

export default function LibraryRoleGate({channelId}:{channelId:string}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const channel=channelById(channelId);
  useEffect(()=>{
    const panel=dialog.current;
    if(panel&&!panel.open)panel.showModal();
  },[]);
  if (!channel) return null;
  const executive=libraryAudience(channel)==='executive';
  const close=()=>window.location.replace('/library');
  return <dialog ref={dialog} className={s.dialog} aria-labelledby="role-title"
    aria-describedby="role-description" onCancel={e=>{e.preventDefault();close();}}>
    <button className={s.close} aria-label="닫기" onClick={close}>×</button>
    <span aria-hidden="true" className={`material-symbols-outlined ${s.lock}`}>lock</span>
    <p className={s.eyebrow}>{channel.name}</p>
    <h1 id="role-title">{executive?'임원 자격 확인이 필요해요':'담당자 전용 자료입니다'}</h1>
    <p className={s.intro} id="role-description">
      {executive?'현재 계정의 임원 자격을 확인할 수 없습니다. 임원으로 활동 중이라면 본부에 BNI Pay 임원 등록과 임기 확인을 요청해 주세요.'
        :`${channel.audience} 담당자만 열 수 있습니다. 담당자라면 본부에 권한 확인을 요청해 주세요.`}
    </p>
    <a className={s.pay} href="/library">일반 자료실로 돌아가기 <span aria-hidden="true">→</span></a>
    <a className={s.back} href={`/library?channel=${encodeURIComponent(channelId)}`}>권한 다시 확인하기</a>
  </dialog>;
}
