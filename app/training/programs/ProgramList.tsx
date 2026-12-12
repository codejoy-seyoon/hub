'use client';

import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useEffect,useRef,useState} from 'react';
import heading from '@/components/training/heading.module.css';
import {getTraining,trainingImg,trainingPast} from '@/lib/data/trainings';
import {
  attachmentUrl,attendees,categories,eventTime,programListUrl,registrationState,
  type CalendarData,type CalendarEvent,
} from '@/lib/training/calendar';
import {useSchedule} from '../schedule/useSchedule';
import s from './programs.module.css';

const states={past:'지난 교육',pending:'신청 준비 중',full:'신청 마감',open:'신청 가능'};

function ProgramCard({item,count,course}:{item:CalendarEvent;count:number|null;course?:string}){
  const [failed,setFailed]=useState('');
  const photo=item.attachments?.find(file=>file.image);
  const image=photo?attachmentUrl(item.id,photo.id):trainingImg(getTraining(item.id)?.img??'');
  const state=trainingPast(item.endDate)?'past':registrationState(item,count);
  const query=course?'course='+encodeURIComponent(course):'';
  const href=item.revision>0?'/training/schedule/'+item.id+'?from=programs'+(query?'&'+query:''):
    '/training/'+item.id+(query?'?'+query:'');
  const dates=item.date+(item.endDate===item.date?'':' – '+item.endDate);
  return <Link href={href} prefetch={false} className={s.card}>
    <div className={s.cover}>
      {image&&failed!==image?
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" onError={()=>setFailed(image)} />:
        <div className={s.placeholder} aria-hidden="true">
          <span>{item.course}</span>
          <strong>{Number(item.date.slice(5,7))}월 {Number(item.date.slice(8))}일</strong>
        </div>}
      <span className={s.state} data-state={state}>{states[state]}</span>
    </div>
    <div className={s.info}>
      <p className={s.date}>{dates} · {eventTime(item)}</p>
      <h3>{item.title}</h3>
      <p className={s.who}>{[item.chapter,item.who].filter(Boolean).join(' · ')}</p>
      <div className={s.foot}>
        <strong>{item.price===null?'수강료 미정':item.price===0?'무료':item.price.toLocaleString('ko-KR')+'원'}</strong>
        {state!=='past'&&count!==null&&item.capacity!==null&&<span>신청 {count} / {item.capacity}명</span>}
      </div>
    </div>
  </Link>;
}

export default function ProgramList({initial,live}:{initial:CalendarData;live:boolean}){
  const {data,reload}=useSchedule(initial,live);
  const filter=useSearchParams().get('course');
  const selected=categories.find(c=>c.name===filter)?.name;
  const tabs=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const row=tabs.current;
    const active=row?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if(!row||!active)return;
    const center=()=>{
      row.scrollLeft=active.offsetLeft+(active.offsetWidth-row.clientWidth)/2;
    };
    const observer=new ResizeObserver(center);
    observer.observe(row);
    return ()=>observer.disconnect();
  },[selected]);
  const groups=categories.filter(c=>!selected||c.name===selected).map(c=>{
    const items=data.items.filter(item=>item.course===c.name)
      .sort((a,b)=>Number(trainingPast(a.endDate))-Number(trainingPast(b.endDate)));
    return {...c,items};
  }).filter(c=>c.items.length);
  const total=groups.reduce((sum,group)=>sum+group.items.length,0);
  function selectCourse(course?:string){
    if(course!==selected)window.history.replaceState(null,'',programListUrl(course));
  }
  return <div className={s.catalog}>
    <div className={heading.courseTabs} ref={tabs} role="group" aria-label="교육 과정 선택">
      <button type="button" aria-pressed={!selected} onClick={()=>selectCourse()}>전체</button>
      {categories.map(c=><button type="button" key={c.name}
        aria-pressed={selected===c.name} onClick={()=>selectCourse(c.name)}>{c.name}</button>)}
    </div>
    <p className="sr-only" aria-live="polite">{selected??'전체'} 교육 {total}개</p>
    {data.unavailable&&<p className={s.notice} role="status">교육 일정을 불러오지 못했습니다. <button onClick={()=>void reload()}>다시 시도</button></p>}
    {!data.unavailable&&!total&&<div className={s.empty}>
      <h2>{selected??'전체'}</h2>
      <p>등록된 교육이 없습니다.</p>
      {selected&&<button onClick={()=>selectCourse()}>전체 교육 보기</button>}
    </div>}
    {groups.map(group=><section key={group.name} className={group.color} aria-label={group.name}>
      <h2 className={s.sectionTitle}><span className={s.dot} aria-hidden="true"/>{group.name}<small>{group.items.length}</small></h2>
      <div className={s.cards}>
        {group.items.map(item=><ProgramCard key={item.id} item={item} count={attendees(data,item.id)} course={selected}/>)}
      </div>
    </section>)}
  </div>;
}
