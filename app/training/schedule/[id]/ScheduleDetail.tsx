'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {attendees,eventTime,type CalendarData,type ScheduleRecord} from '@/lib/training/calendar';
import {fullLabel} from '../dates';
import {useSchedule} from '../useSchedule';
import {EventEditor} from '../EventEditor';
import s from './detail.module.css';

export function ScheduleDetail({id,initial,binding,back}:{id:string;initial:CalendarData;binding?:string;back:string}){
  const {data,apply}=useSchedule(initial);
  const item=data.items.find(t=>t.id===id);
  const [editing,setEditing]=useState<typeof item>();
  const [updated,setUpdated]=useState(false);
  const router=useRouter();
  const count=attendees(data,id);
  function saved(row:ScheduleRecord){
    setEditing(undefined);
    if(row.content){apply(row);setUpdated(true);router.refresh();}
    else {router.replace(back);router.refresh();}
  }
  const returnLink=<Link className={s.back} href={back}>← 교육 일정</Link>;
  if(!item)return <main className={s.page}>{returnLink}<h1>일정을 찾을 수 없습니다.</h1></main>;
  const range=item.date===item.endDate?fullLabel(item.date)+' · '+eventTime(item):
    fullLabel(item.date)+(item.allDay?'':' '+item.start)+' – '+fullLabel(item.endDate)+(item.allDay?' · 종일':' '+item.end);
  return <main className={'schedule-detail '+s.page}>
    <div className={s.row}>
      {returnLink}
      {binding&&<button className={s.edit} onClick={()=>{setEditing(item);setUpdated(false);}}>일정 수정 · 삭제</button>}
    </div>
    {updated&&<p role="status">수정 사항을 저장했습니다.</p>}
    <p className={s.tag}>{[item.course,item.chapter].filter(Boolean).join('　·　')}</p>
    <h1>{item.title}</h1>
    <p className={s.date}>{range} (한국 시간)</p>
    <dl>
      <div><dt>담당 트레이너</dt><dd>{item.who||'미정'}</dd></div>
      <div><dt>수강료</dt><dd>{item.price===null?'미정':item.price===0?'무료':item.price.toLocaleString('ko-KR')+'원'}</dd></div>
      <div><dt>신청 인원 / 정원</dt><dd aria-live="polite">{count??'–'} / {item.capacity===null?'미정':item.capacity+'명'}</dd></div>
      <div><dt>교육 형태</dt><dd>{item.mode}</dd></div>
      {item.place&&<div className={s.full}><dt>장소</dt><dd>{item.place}</dd></div>}
    </dl>
    {count===null&&<p>신청 인원을 불러오지 못했습니다.</p>}
    {item.description&&<section><h2>교육 안내</h2><p>{item.description.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s*]+)/gi).map((part,i)=>
      part.startsWith('**')&&part.endsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:
      /^https?:\/\//i.test(part)?<a key={i} href={part} rel="noopener noreferrer" target="_blank">{part}</a>:part)}</p></section>}
    {item.url&&<a className={s.cta} href={item.url} target="_blank" rel="noopener noreferrer">관련 링크 열기 ↗</a>}
    {binding&&editing&&<EventEditor date={editing.date} existing={editing} binding={binding} count={count}
      trainers={[...new Set(data.items.map(t=>t.who).filter(Boolean))]} close={()=>setEditing(undefined)} saved={saved}/>}
  </main>;
}
