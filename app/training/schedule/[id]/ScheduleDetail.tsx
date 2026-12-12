'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {attachmentUrl,attendees,eventTime,type CalendarData,type ScheduleRecord} from '@/lib/training/calendar';
import {fullLabel} from '../dates';
import {useSchedule} from '../useSchedule';
import {Registration} from '../Registration';
import {GuideView} from '../GuideView';
import {EventEditor} from '../EventEditor';
import s from './detail.module.css';

export function ScheduleDetail({id,initial,binding,back,download}:{id:string;download:boolean;initial:CalendarData;binding?:string;back:string}){
  const {data,apply,reload}=useSchedule(initial);
  const item=data.items.find(t=>t.id===id);
  const [editing,setEditing]=useState<typeof item>();
  const [updated,setUpdated]=useState('');
  const router=useRouter();
  const count=attendees(data,id);
  function saved(row:ScheduleRecord){
    setEditing(undefined);
    if(row.content){apply(row);setUpdated('수정 사항을 저장했습니다.');router.refresh();}
    else {router.replace(back);router.refresh();}
  }
  const returnLink=<Link className={s.back} href={back}>← {back.startsWith('/training/programs')?'교육 과정':'교육 일정'}</Link>;
  if(!item)return <main className={s.page}>{returnLink}<h1>일정을 찾을 수 없습니다.</h1></main>;
  const range=item.date===item.endDate?fullLabel(item.date)+' · '+eventTime(item):
    fullLabel(item.date)+(item.allDay?'':' '+item.start)+' – '+fullLabel(item.endDate)+(item.allDay?' · 종일':' '+item.end);
  return <main className={'schedule-detail '+s.page}>
    <div className={s.row}>
      {returnLink}
      {binding&&<button className={s.edit} onClick={()=>{setEditing(item);setUpdated('');}}>일정 수정 · 삭제</button>}
    </div>
    {updated&&<p role="status">{updated}</p>}
    <p className={s.tag}>{[item.course,item.chapter].filter(Boolean).join('　·　')}</p>
    <h1>{item.title}</h1>
    <p className={s.date}>{range} (한국 시간)</p>
    <dl>
      <div><dt>담당 트레이너</dt><dd>{item.who||'미정'}</dd></div>
      <div><dt>수강료</dt><dd>{item.price===null?'미정':item.price===0?'무료':item.price.toLocaleString('ko-KR')+'원'}</dd></div>
      <div><dt>신청 인원 / 정원</dt><dd aria-live="polite">{count??'–'} / {item.capacity===null?'미정':item.capacity+'명'}</dd></div>
      <div><dt>교육 형태</dt><dd>{item.mode}</dd></div>
      {item.deadline&&<div className={s.full}><dt>신청 마감 일시</dt><dd>{item.deadline.replace('T',' ')} (한국 시간)</dd></div>}
      {item.place&&<div className={s.full}><dt>장소</dt><dd>{item.place}</dd></div>}
    </dl>
    {count===null&&<p>신청 인원을 불러오지 못했습니다.</p>}
    {(item.rich||item.description||!!item.attachments?.length)&&<section><h2>교육 안내</h2>{item.rich?<GuideView rich={item.rich}/>:<p>{item.description.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s*]+)/gi).map((part,i)=>
      part.startsWith('**')&&part.endsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:
      /^https?:\/\//i.test(part)?<a key={i} href={part} rel="noopener noreferrer" target="_blank">{part}</a>:part)}</p>}
      {item.attachments?.filter(f=>f.image).map(f=><img className={s.image} key={f.id} src={attachmentUrl(id,f.id)} alt={f.name} loading="lazy"/>)}
      {item.attachments?.some(f=>!f.image)&&<div className={s.documents}>
        <strong>첨부파일</strong>
        {download?item.attachments.filter(f=>!f.image).map(f=>
          <a download={f.name} key={f.id} href={attachmentUrl(id,f.id)}>↓ {f.name} · {Math.ceil(f.size/1024).toLocaleString('ko-KR')} KB</a>):
          <Link href="/member?to=schedule">멤버로 로그인하고 파일 받기 →</Link>}
      </div>}
    </section>}
    <Registration item={item} count={count} reload={reload}/>
    {item.url&&<a className={s.cta} href={item.url} target="_blank" rel="noopener noreferrer">관련 링크 열기 ↗</a>}
    {binding&&editing&&<EventEditor onDraft={()=>{setEditing(undefined);setUpdated('임시저장했습니다. 달력 상단의 내 임시저장에서 이어 쓰세요.');}} date={editing.date} existing={editing} binding={binding} count={count}
      trainers={[...new Set(data.items.map(t=>t.who).filter(Boolean))]} close={()=>setEditing(undefined)} saved={saved}/>}
  </main>;
}
