'use client';
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {registrationState,closedMessage,type CalendarData,type CalendarEvent} from '@/lib/training/calendar';
import s from './registration.module.css';

export function Registration({item,count,reload,checkout=false}:{item:CalendarEvent;count:number|null;reload?:()=>Promise<CalendarData|undefined>;checkout?:boolean}){
  const state=registrationState(item,count);
  const modal=useRef<HTMLDialogElement>(null);
  const [checking,setChecking]=useState(false);
  useEffect(()=>{
    const el=modal.current;
    if(state==='full'&&el&&!el.open)el.showModal();
    if(state!=='full')el?.close();
    return ()=>el?.close();
  },[state]);
  async function check(){
    if(checking)return;
    setChecking(true);
    try{
      const data=await reload?.();
      if(!data)throw new Error();
      const latest=data.items.find((t:CalendarEvent)=>t.id===item.id);
      if(latest&&data.counts&&registrationState(latest,data.counts[item.id]??0)==='open'){
        window.location.assign('/training/checkout?trainingId='+item.id);return;
      }
      if(!data.counts)throw new Error();
    }catch{window.alert('신청 인원을 확인하지 못했습니다. 다시 시도해 주세요.');}
    finally{setChecking(false);}
  }
  const label=state==='full'?'신청 마감':state==='past'?'종료된 교육':state==='pending'?'신청 준비 중':'수강 신청하기';
  return <div className={s.panel}>
    <div aria-live="polite"><strong>{state==='full'?closedMessage:state==='open'?((item.capacity??0)-(count??0))+'명 신청 가능':label}</strong>
      {state!=='open'&&checkout&&<Link href={'/training/schedule/'+item.id}>교육 일정 상세 보기 →</Link>}
    </div>
    {!checkout&&<button disabled={state!=='open'||checking} onClick={check}>{checking?'확인 중…':label}</button>}
    <dialog ref={modal} className={s.modal} aria-label="신청 마감">
      <strong>{closedMessage}</strong><p>{item.title}</p>
      <button onClick={()=>modal.current?.close()}>확인</button>
    </dialog>
  </div>;
}
