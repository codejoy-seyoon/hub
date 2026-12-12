'use client';
import { useState } from 'react';
import { afterLogin, type HubDestination } from '@/lib/auth/hub-destinations';
import s from './pay-login.module.css';

export default function PayLoginForm({ destination = 'notifications' }: {destination?: HubDestination}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  return <form className={s.form} onSubmit={async event=>{
    event.preventDefault();if(busy)return;
    const form=event.currentTarget,data=new FormData(form);
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/auth/pay/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:data.get('email'),password:data.get('password')}),cache:'no-store'});
      const result=await response.json();
      if(!response.ok){
        const messages:Record<string,string>={invalid_credentials:'이메일과 비밀번호를 다시 확인해 주세요.',too_many_attempts:'로그인 시도가 많아요. 잠시 후 다시 시도해 주세요.',account_sync_pending:'새 계정 정보를 가져오고 있어요. 잠시 후 다시 로그인해 주세요.',account_unavailable:'계정 상태를 확인할 수 없어요. 본부에 문의해 주세요.'};
        setError(messages[result.error]??'지금은 로그인을 연결할 수 없어요. 잠시 후 다시 시도해 주세요.');return;
      }
      form.reset();
      try{localStorage.setItem('hub-session-change',String(Date.now()));}catch{}
      // 앱이 마지막 화면을 복원할 때 이미 끝난 로그인 양식으로 돌아가지 않는다.
      window.location.replace(afterLogin(destination));
    }catch{setError('연결을 확인한 뒤 다시 시도해 주세요.');}finally{setBusy(false);}
  }}>
    <label>BNI Pay 이메일<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
    <label>비밀번호<input name="password" type="password" autoComplete="current-password" required maxLength={1024} /></label>
    {error&&<p role="alert">{error}</p>}
    <button disabled={busy} type="submit">{busy?'로그인 확인 중…':'Hub 로그인'}</button>
  </form>;
}
