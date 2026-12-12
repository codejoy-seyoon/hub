'use client';

import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useState} from 'react';
import {TrainingFilters} from '@/components/training/TrainingFilters';
import {getTraining,trainingImg,trainingPast} from '@/lib/data/trainings';
import {
  attachmentUrl,attendees,categories,eventTime,programListUrl,registrationState,
  type CalendarData,type CalendarEvent,
} from '@/lib/training/calendar';
import {useSchedule} from '../schedule/useSchedule';
import s from './programs.module.css';

const states={past:'지난 교육',pending:'신청 준비 중',full:'신청 마감',open:'신청 가능'};
const monthly='이달의 트레이닝';
// 교육 과정 화면에서만 우선순위를 적용한다. 달력의 색상과 분류 순서는 유지한다.
const priority:CalendarEvent['course'][]=[monthly,'특강','필수','기본'];
const courseOrder=[...priority,...categories.map(c=>c.name).filter(name=>!priority.includes(name))];
const options=[{key:'',name:'전체'},...courseOrder.map(name=>({key:name,name}))];
const trainingPoster=trainingImg('photo-1543269865-cbf427effbad',1500);

function OpenArrow(){
  return <span className={s.arrow} aria-hidden="true">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12h18M13 4l8 8-8 8"/>
    </svg>
  </span>;
}

function MonthlyPreview(){
  return <Link href="/training/schedule" prefetch={false} className={s.preview} data-tile="feature">
    <div className={s.cover} style={{backgroundImage:'url("'+trainingPoster+'")'}}/>
    <div className={s.info}>
      <h2>{monthly}</h2>
      <p>새 일정 준비 중</p>
      <span>교육 일정 보기 <OpenArrow/></span>
    </div>
  </Link>;
}

function ProgramCard({item,count,course,featured=false}:{item:CalendarEvent;count:number|null;course?:string;featured?:boolean}){
  const [failed,setFailed]=useState('');
  const wide=!course&&(item.course==='특강'||item.course===monthly);
  const photo=item.attachments?.find(file=>file.image);
  const image=photo?attachmentUrl(item.id,photo.id):trainingImg(getTraining(item.id)?.img??'',wide?1200:600);
  const src=failed===trainingPoster?'':image&&failed!==image?image:featured?trainingPoster:'';
  const color=categories.find(c=>c.name===item.course)?.color??'c-neutral';
  const state=trainingPast(item.endDate)?'past':registrationState(item,count);
  const query=course?'course='+encodeURIComponent(course):'';
  const href=item.revision>0?'/training/schedule/'+item.id+'?from=programs'+(query?'&'+query:''):
    '/training/'+item.id+(query?'?'+query:'');
  const dates=item.date+(item.endDate===item.date?'':' – '+item.endDate);
  return <article className={s.card+' '+color} data-tile={featured?'feature':wide?'wide':'regular'}>
    <div className={s.cover}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src&&<img src={src} alt="" loading={featured?'eager':'lazy'} onError={()=>setFailed(src)} />}
    </div>
    <div className={s.labels}>
      {course?<span className={s.category}>{item.course}</span>:
        <Link href={programListUrl(item.course)} prefetch={false} className={s.category} aria-label={item.course+' 과정만 보기'}>{item.course}</Link>}
      <span className={s.state} data-state={state}>{states[state]}</span>
    </div>
    <div className={s.info}>
      <p className={s.date}>{dates} · {eventTime(item)}</p>
      <h3><Link href={href} prefetch={false}>{item.title}</Link></h3>
      <p className={s.who}>{[item.chapter,item.who].filter(Boolean).join(' · ')}</p>
      <div className={s.foot}>
        <strong>{item.price===null?'수강료 미정':item.price===0?'무료':item.price.toLocaleString('ko-KR')+'원'}</strong>
        {state!=='past'&&count!==null&&item.capacity!==null&&<span>신청 {count} / {item.capacity}명</span>}
        {!course&&<OpenArrow/>}
      </div>
    </div>
  </article>;
}

export default function ProgramList({initial,live}:{initial:CalendarData;live:boolean}){
  const {data,reload}=useSchedule(initial,live);
  const filter=useSearchParams().get('course');
  const selected=categories.find(c=>c.name===filter)?.name;
  // 같은 과정에서는 다가오는 교육을 먼저, 그 안에서는 달력 순서대로 보여준다.
  const items=data.items.filter(item=>!selected||item.course===selected)
    .sort((a,b)=>courseOrder.indexOf(a.course)-courseOrder.indexOf(b.course)
      ||Number(trainingPast(a.endDate))-Number(trainingPast(b.endDate)));
  const featured=!selected&&items.find(item=>item.course===monthly&&!trainingPast(item.endDate));
  const total=items.length;
  function selectCourse(course?:string){
    if(course!==selected)window.history.replaceState(null,'',programListUrl(course));
  }
  return <div className={s.catalog}>
    <TrainingFilters label="교육 과정 선택" options={options} value={selected??''} onSelect={selectCourse}/>
    <p className="sr-only" aria-live="polite">{selected??'전체'} 교육 {total}개</p>
    {data.unavailable&&<p className={s.notice} role="status">교육 일정을 불러오지 못했습니다. <button onClick={()=>void reload()}>다시 시도</button></p>}
    {!data.unavailable&&!total&&<div className={s.empty}>
      <h2>{selected??'전체'}</h2>
      <p>등록된 교육이 없습니다.</p>
      {selected&&<button onClick={()=>selectCourse()}>전체 교육 보기</button>}
    </div>}
    {total>0&&<section className={selected?s.cards:s.gallery} aria-label={selected??'전체 교육'}>
      {featured?<ProgramCard key={featured.id} item={featured} count={attendees(data,featured.id)} featured/>:
        !selected&&!data.unavailable&&<MonthlyPreview/>}
      {items.map(item=>item!==featured&&<ProgramCard key={item.id} item={item} count={attendees(data,item.id)} course={selected}/>)}
    </section>}
  </div>;
}
