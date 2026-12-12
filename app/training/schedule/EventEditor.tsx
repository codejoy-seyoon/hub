'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
const GuideEditor=dynamic(()=>import('./GuideEditor'),{ssr:false,loading:()=> <p>편집기를 여는 중…</p>});
import {useEffect,useRef,useState} from 'react';
import {blankEvent,calendarLabel,eventFields,modes,recordSchema,
  type CalendarEvent,type EventFields,type ScheduleRecord} from '@/lib/training/calendar';
import {completeUrl,deadlinePassed,draftContent,type Draft} from '@/lib/training/calendar';
import {CoursePicker,UploadPanel,type Upload} from './EditorTools';
import {fullLabel} from './dates';
import {regionCalendars} from './regions';
import s from './editor.module.css';

type Props={
  draft?:Draft;onDraft:()=>void;date:string;chapter?:string;binding:string;existing?:CalendarEvent;count?:number|null;
  trainers:string[];counts?:Record<string,number>|null;dayItems?:CalendarEvent[];close:()=>void;saved:(row:ScheduleRecord)=>void;
};

export function EventEditor({draft,onDraft,date,chapter,binding,existing,count=0,trainers,counts,dayItems,close,saved}:Props) {
  const target=draft?.content.target??(existing?{id:existing.id,revision:existing.revision}:undefined);
  const [uploads,setUploads]=useState<Upload[]>([]);
  const link=useRef<HTMLInputElement>(null);
  const [initial]=useState<EventFields>(()=>{
    if(draft){const {target:_,...fields}=draft.content;return fields;}
    if(!existing)return blankEvent(date,chapter);
    const {id,revision,...fields}=existing;
    return fields;
  });
  const [value,setValue]=useState(initial);
  const [detail,setDetail]=useState(!!existing||!!draft);
  const [confirm,setConfirm]=useState<'discard'|'delete'|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const id=useRef(draft?.id);
  const dialog=useRef<HTMLDialogElement>(null);
  const title=useRef<HTMLInputElement>(null);
  const dirty=!!uploads.length||JSON.stringify(value)!==JSON.stringify(initial);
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
  async function save(temporary=false){
    if(busy)return;
    if(confirm==='discard')return close();
    const deleting=confirm==='delete';
    const parsed=temporary?draftContent.safeParse({...value,target}):eventFields.safeParse(value);
    if(!deleting&&!parsed.success){
      setError(parsed.error.issues[0].message);
      if(parsed.error.issues.some(issue=>issue.path[0]==='endDate'))setDetail(true);
      if(parsed.error.issues.some(issue=>issue.path[0]==='url'))link.current?.focus();
      return;
    }
    id.current??=crypto.randomUUID();
    const draftRef=draft?{id:draft.id,revision:draft.revision}:undefined;
    const payload=temporary?{id:id.current,revision:draft?.revision,content:parsed.data}:
      {id:target?.id??id.current,revision:target?.revision,source:deleting?undefined:draftRef,content:deleting?undefined:parsed.data};
    setBusy(true);setError('');
    try{
      const headers=new Headers({'X-Calendar-Account':binding});
      let body:FormData|string;
      if(uploads.length&&!deleting){
        body=new FormData();
        body.set('payload',JSON.stringify(payload));
        for(const {image,file} of uploads)body.append(image?'image':'file',file);
      }else{
        headers.set('Content-Type','application/json');
        body=JSON.stringify(payload);
      }
      const response=await fetch('/api/training/schedule'+(temporary?'?draft=1':''),{
        method:deleting?'DELETE':(temporary?draft:target)?'PATCH':'POST',headers,body,
      });
      const data=await response.json();
      if(!response.ok){setError(data.error||'일정을 저장하지 못했습니다.');return;}
      if(temporary){onDraft();return;}
      saved(recordSchema.parse(data));
    }catch{setError('저장 결과를 확인하지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.');}
    finally{setBusy(false);}
  }
  const heading=confirm==='delete'?'일정을 삭제할까요?':confirm?'작성을 그만둘까요?':draft?'임시저장 이어 쓰기':existing?'일정 수정':detail?'상세 일정 등록':'일정 추가';
  const amount=(key:'price'|'capacity',max:number)=>(
    <input type="text" inputMode="numeric" placeholder={key==='price'?'무료는 0':'0은 마감'}
      value={value[key]?.toLocaleString('ko-KR')??''}
      onChange={e=>{
        const raw=e.target.value.replaceAll(',','').trim();
        if(/^\d*$/.test(raw)&&raw.length<=max)change({[key]:raw?Number(raw):null});
      }}/>
  );
  return <dialog ref={dialog} className={s.dialog} data-wide={detail&&!confirm} aria-labelledby="editor-title"
    onCancel={e=>{e.preventDefault();cancel();}} onClick={e=>{if(e.target===e.currentTarget)cancel();}}>
    <form onSubmit={e=>{e.preventDefault();void save();}}>
      <div className={s.top}>
        <h2 id="editor-title">{heading}</h2>
        <button type="button" onClick={cancel} disabled={busy} aria-label="닫기">×</button>
      </div>
      {confirm?<div className={s.question}>
        <strong>{existing?.title||value.title}</strong>
        <p>{fullLabel(existing?.date||value.date)}</p>
        <p>{confirm==='delete'?'달력에서 이 일정만 삭제합니다. 기존 신청과 결제 내역은 유지됩니다.':'저장하지 않은 변경 내용이 사라집니다.'}</p>
      </div>:<div inert={busy} className={s.fields}>
        <div className={s.pair}>
          <label>시작일<input type="date" required value={value.date} onChange={e=>{
            const date=e.target.value;
            change({date,endDate:value.date===value.endDate||date>value.endDate?date:value.endDate});
          }}/></label>
          <CoursePicker value={value.course} select={course=>change({course})}/>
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
        <div className={s.start}>
          <label htmlFor="registration-deadline">신청 마감 일시 (선택 · 한국 시간)</label>
          <input id="registration-deadline" type="datetime-local" value={value.deadline??''} onChange={e=>change({deadline:e.target.value||undefined})}/>
          {value.deadline&&<button type="button" className={s.clearDate} onClick={()=>change({deadline:undefined})}>마감 일시 지우기</button>}
        </div>
        <div className={s.preview}><small>달력 미리보기 · {deadlinePassed(value)?'신청 기한 종료 · 마감 일시를 변경해 주세요.':value.capacity===null?'정원을 입력하면 신청을 열 수 있습니다.':value.capacity===0||count!==null&&value.capacity<=count?'신청 마감 · 정원을 늘리면 다시 열립니다.':count===null?'인원 확인 중':(value.capacity-count)+'명 신청 가능 · 정원 0은 마감'}</small><strong title={calendarLabel(value,count)}>{calendarLabel(value,count)}</strong></div>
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
        <label>관련 링크 (선택)<input ref={link} type="text" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={1500}
          placeholder="hub.bnikorea.com" value={value.url} onChange={e=>change({url:e.target.value})}
          onBlur={e=>{const url=completeUrl(e.target.value);if(url!==value.url)change({url});}}/></label>
        {detail?<div>
          <GuideEditor value={value} change={change}/>
          <UploadPanel files={uploads} update={setUploads} kept={value.attachments??[]}
            record={draft?.id??existing?.id} draft={!!draft} error={setError}
            remove={id=>change({attachments:value.attachments?.filter(file=>file.id!==id)})}/>
        </div>:<small className={s.hint}>{value.allDay?'종일 일정':('종료 '+(value.endDate!==value.date?'다음 날 ':'')+value.end+' · 한국 시간')} · 상세 입력에서 변경할 수 있습니다.</small>}
        {!detail&&!!dayItems?.length&&<div className={s.others}><b>이날 등록된 일정</b>
          {dayItems.map(item=><Link key={item.id} href={'/training/schedule/'+item.id} onClick={e=>{if(dirty&&!window.confirm('작성 중인 내용을 버리고 이동할까요?'))e.preventDefault();}}>{calendarLabel(item,counts?(counts[item.id]??0):null)} ›</Link>)}
        </div>}
      </div>}
      {error&&<p className={s.error} role="alert">{error}</p>}
      <div className={s.actions}>
        {!confirm&&!draft&&existing&&<button className={s.remove} type="button" onClick={()=>{setError('');setConfirm('delete');}} disabled={busy}>삭제</button>}
        {!confirm&&!detail&&<button className={s.more} type="button" disabled={busy} onClick={()=>setDetail(true)}>상세 입력</button>}
        {!confirm&&<button type="button" className={s.draft} disabled={busy} onClick={()=>save(true)}>임시저장</button>}
        <button disabled={busy} type="button" onClick={cancel}>{confirm==='discard'?'계속 작성':'취소'}</button>
        <button className={s.primary} disabled={busy} type="submit">{busy?'처리 중…':confirm==='delete'?'일정 삭제':confirm?'버리기':target?'수정 저장':'일정 추가'}</button>
      </div>
    </form>
  </dialog>;
}
