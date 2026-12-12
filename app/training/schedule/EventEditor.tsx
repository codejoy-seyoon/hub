'use client';

import Link from 'next/link';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {blankEvent,calendarLabel,categories,eventFields,modes,recordSchema,
  type CalendarEvent,type EventFields,type ScheduleRecord} from '@/lib/training/calendar';
import {fullLabel} from './dates';
import {regionCalendars} from './regions';
import s from './editor.module.css';

type Props={
  date:string;chapter?:string;binding:string;existing?:CalendarEvent;count?:number|null;
  trainers:string[];counts?:Record<string,number>|null;dayItems?:CalendarEvent[];close:()=>void;saved:(row:ScheduleRecord)=>void;
};

export function EventEditor({date,chapter,binding,existing,count=0,trainers,counts,dayItems,close,saved}:Props) {
  const [initial]=useState<EventFields>(()=>{
    if(!existing)return blankEvent(date,chapter);
    const {id,revision,...fields}=existing;
    return fields;
  });
  const [value,setValue]=useState(initial);
  const [detail,setDetail]=useState(!!existing);
  const [confirm,setConfirm]=useState<'discard'|'delete'|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const id=useRef(existing?.id);
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useRef<HTMLInputElement>(null);
  const notes=useRef<HTMLTextAreaElement>(null);
  const dirty=JSON.stringify(value)!==JSON.stringify(initial);
  const change=(patch:Partial<EventFields>)=>{setValue(v=>({...v,...patch}));setError('');};
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    title.current?.focus();
    return ()=>el.close();
  },[]);
  function cancel(){
    if(busy)return;
    if(confirm)setConfirm(null);
    else if(dirty)setConfirm('discard');
    else close();
  }
  function format(before:string,after=''){
    const input=notes.current!;
    const start=input.selectionStart,end=input.selectionEnd;
    const fragment=value.description.slice(start,end)||'내용';
    change({description:value.description.slice(0,start)+before+fragment+after+value.description.slice(end)});
    requestAnimationFrame(()=>{input.focus(); input.setSelectionRange(start+before.length,start+before.length+fragment.length);});
  }
  async function submit(e:FormEvent){
    e.preventDefault();
    if(busy)return;
    if(confirm==='discard')return close();
    const deleting=confirm==='delete';
    const parsed=eventFields.safeParse(value);
    if(!deleting&&!parsed.success){
      setError(parsed.error.issues[0].message);
      if(parsed.error.issues.some(issue=>issue.path[0]==='endDate'))setDetail(true);
      return;
    }
    id.current??=crypto.randomUUID();
    const payload={id:id.current,revision:existing?.revision,content:deleting?undefined:parsed.data};
    setBusy(true);setError('');
    try{
      const response=await fetch('/api/training/schedule',{
        method:deleting?'DELETE':existing?'PATCH':'POST',
        headers:{'Content-Type':'application/json','X-Calendar-Account':binding},
        body:JSON.stringify(payload),
      });
      const data=await response.json();
      if(!response.ok){setError(data.error||'일정을 저장하지 못했습니다.');return;}
      saved(recordSchema.parse(data));
    }catch{setError('저장 결과를 확인하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');}
    finally{setBusy(false);}
  }
  const heading=confirm==='delete'?'일정을 삭제할까요?':confirm?'작성을 그만둘까요?':existing?'일정 수정':detail?'상세 일정 등록':'일정 추가';
  const amount=(key:'price'|'capacity',max:number)=>(
    <input type="text" inputMode="numeric" placeholder={key==='price'?'무료는 0':'예) 30'}
      value={value[key]?.toLocaleString('ko-KR')??''}
      onChange={e=>{
        const raw=e.target.value.replaceAll(',','').trim();
        if(/^\d*$/.test(raw)&&raw.length<=max)change({[key]:raw?Number(raw):null});
      }}/>
  );
  return <dialog ref={dialog} className={s.dialog} data-wide={detail&&!confirm} aria-labelledby="editor-title"
    onCancel={e=>{e.preventDefault();cancel();}} onClick={e=>{if(e.target===e.currentTarget)cancel();}}>
    <form onSubmit={submit}>
      <div className={s.top}>
        <h2 id="editor-title">{heading}</h2>
        <button type="button" onClick={cancel} disabled={busy} aria-label="닫기">×</button>
      </div>
      {confirm?<div className={s.question}>
        <strong>{existing?.title||value.title}</strong>
        <p>{fullLabel(existing?.date||value.date)}</p>
        <p>{confirm==='delete'?'달력에서 이 일정만 삭제합니다. 기존 신청과 결제 내역은 유지됩니다.':'저장하지 않은 변경 내용이 사라집니다.'}</p>
      </div>:<fieldset disabled={busy} className={s.fields}>
        <div className={s.pair}>
          <label>시작일<input type="date" required value={value.date} onChange={e=>{
            const date=e.target.value;
            change({date,endDate:value.date===value.endDate||date>value.endDate?date:value.endDate});
          }}/></label>
          <label>교육 과정<div className={s.category}>
            <span className={categories.find(c=>c.name===value.course)?.color}/>
            <select aria-label="교육 과정 선택" value={value.course} onChange={e=>change({course:e.target.value as EventFields['course']})}>
              {categories.map(c=><option key={c.name}>{c.name}</option>)}
            </select></div>
          </label>
        </div>
        <label>과목명<input ref={title} required maxLength={120} placeholder="예) 신규 멤버 교육" value={value.title} onChange={e=>change({title:e.target.value})}/></label>
        <div className={s.pair}>
          <label>담당 트레이너<input list="trainer-options" maxLength={80} placeholder="이름 입력 또는 선택" value={value.who} onChange={e=>change({who:e.target.value})}/></label>
          <datalist id="trainer-options">{trainers.map(t=><option key={t} value={t}/>)}</datalist>
          <div className={s.start}><span>시작 시간 <label className={s.check}><input type="checkbox" aria-label="종일" checked={value.allDay} onChange={e=>change({allDay:e.target.checked})}/>종일</label></span>
            <input aria-label="시작 시간" type="time" disabled={value.allDay} required value={value.start} onChange={e=>{
              const start=e.target.value;
              if(!start)return;
              const minutes=Number(start.slice(0,2))*60+Number(start.slice(3))+60;
              const end=String(Math.floor(minutes/60)%24).padStart(2,'0')+':'+start.slice(3);
              const next=new Date(Date.parse(value.date+'T00:00Z')+86400000);
              if(!detail||value.date===value.endDate&&start>=value.end)change({start,end,endDate:minutes>=1440&&Number.isFinite(+next)?next.toISOString().slice(0,10):value.date});
              else change({start});
            }}/></div>
        </div>
        <div className={s.pair}><label>수강료 (원){amount('price',9)}</label><label>정원 (명){amount('capacity',5)}</label></div>
        <div className={s.preview}><small>달력 미리보기 · 신청 인원 자동 집계</small><strong>{calendarLabel(value,count)}</strong></div>
        {detail&&<>
          <div className={s.pair}>
            <label>종료일<input type="date" min={value.date} required value={value.endDate} onChange={e=>change({endDate:e.target.value})}/></label>
            <label>종료 시간<input type="time" disabled={value.allDay} required value={value.end} onChange={e=>change({end:e.target.value})}/></label>
          </div>
          <div className={s.pair}>
            <label>주관<input list="chapter-options" maxLength={80} value={value.chapter} onChange={e=>change({chapter:e.target.value})}/></label>
            <datalist id="chapter-options">{['코리아 본부','합동 4개 챕터',...regionCalendars.map(r=>r.chapter)].map(name=><option key={name}>{name}</option>)}</datalist>
            <label>교육 형태<select value={value.mode} onChange={e=>change({mode:e.target.value as EventFields['mode']})}>{modes.map(mode=><option key={mode}>{mode}</option>)}</select></label>
          </div>
          <label>장소<input maxLength={200} placeholder="교육장 또는 온라인 교육 안내" value={value.place} onChange={e=>change({place:e.target.value})}/></label>
        </>}
        <label>관련 링크 (선택)<input type="url" maxLength={1500} placeholder="https://" value={value.url} onChange={e=>change({url:e.target.value})}/></label>
        {detail?<div>
          <label htmlFor="training-notes">교육 안내</label>
          <div className={s.format}><button type="button" onClick={()=>format('**','**')}><b>굵게</b></button>
            <button type="button" onClick={()=>format('• ')}>• 목록</button>
            <button type="button" onClick={()=>change({description:(value.description?value.description+'\n\n':'')+'교육 대상\n\n교육 내용\n\n교육 점수\n\n신청 마감\n\n준비 사항\n\n문의처\n'})}>안내 양식 넣기</button>
          </div>
          <textarea id="training-notes" ref={notes} rows={6} maxLength={10000} placeholder="교육 내용과 신청 안내를 작성하세요." value={value.description} onChange={e=>change({description:e.target.value})}/>
        </div>:<small className={s.hint}>{value.allDay?'종일 일정':('종료 '+(value.endDate!==value.date?'다음 날 ':'')+value.end+' · 한국 시간')} · 상세 입력에서 변경할 수 있습니다.</small>}
        {!detail&&!!dayItems?.length&&<div className={s.others}><b>이날 등록된 일정</b>
          {dayItems.map(item=><Link key={item.id} href={'/training/schedule/'+item.id} onClick={e=>{if(dirty&&!window.confirm('작성 중인 내용을 버리고 이동할까요?'))e.preventDefault();}}>{calendarLabel(item,counts?(counts[item.id]??0):null)} ›</Link>)}
        </div>}
      </fieldset>}
      {error&&<p className={s.error} role="alert">{error}</p>}
      <div className={s.actions}>
        {!confirm&&existing&&<button className={s.remove} type="button" onClick={()=>{setError('');setConfirm('delete');}} disabled={busy}>삭제</button>}
        {!confirm&&!detail&&<button type="button" onClick={()=>setDetail(true)}>상세 입력</button>}
        <button disabled={busy} type="button" onClick={cancel}>{confirm==='discard'?'계속 작성':'취소'}</button>
        <button className={s.primary} disabled={busy} type="submit">{busy?'처리 중…':confirm==='delete'?'일정 삭제':confirm?'버리기':existing?'수정 저장':'일정 추가'}</button>
      </div>
    </form>
  </dialog>;
}
