"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { regionCalendars } from "./regions";
import { TRAININGS, trainingPast, type Training } from "@/lib/data/trainings";
import { advance, calendarDays, dayLabel, dayName, dayOf, fullLabel, monthLabel, periodLabel, todayInKorea, weekday, type View } from "./dates";

const courses = [...TRAININGS].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
// 6월 예시 강좌의 필터 시연용 분류. 실제 일정 연동 시 강좌에 등록된 과정으로 교체한다.
const categories = [
  {name:'온보딩',color:'c-red',ids:['t3','t10']},
  {name:'기본 과정',color:'c-green',ids:['t6','t14']},
  {name:'심화 과정',color:'c-purple',ids:['t8','t9']},
  {name:'LTT 과정',color:'c-blue',ids:['t5']},
  {name:'DnA 과정',color:'c-orange',ids:['t13']},
  {name:'온라인 과정',color:'c-mint',ids:['t2','t7','t15']},
  {name:'오프라인 과정',color:'c-pink',ids:['t1','t4','t11','t12']},
];
const categoryOf=(t:Training)=>categories.find(group=>group.ids.includes(t.id));
const tone=(t:Training)=>categoryOf(t)?.color??'c-neutral';
const labels = {month:'월',week:'주',day:'일'};
const glyphs = {
  trainer:'M5 4H19A2 2 0 0 1 21 6V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18V6A2 2 0 0 1 5 4ZM11 10A2 2 0 1 1 7 10A2 2 0 1 1 11 10ZM6 16C6 12.8 12 12.8 12 16M15 10H18M15 14H17',
  arrow:'M5 12h14m-6-6 6 6-6 6',
  sidebar:'M4 4H20V20H4ZM10 4V20',
  calendar:'M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7M8 14H10M14 14H16M8 17H10',
  list:'M4 6H6M4 12H6M4 18H6M10 6H20M10 12H20M10 18H20',
  back:'M14 7L9 12L14 17', forward:'M10 7L15 12L10 17',
  search:'M16 16L21 21M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 1 1 18 10.5',
  close:'M6 6L18 18M6 18L18 6',
};
function Icon({name}:{name:keyof typeof glyphs}){
  return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={glyphs[name]}/></svg>;
}
function Arrows({label,move}:{label:string;move:(step:number)=>void}){
  return <div className="move">
    <button aria-label={'이전 '+label} onClick={()=>move(-1)}><Icon name="back"/></button>
    <button aria-label={'다음 '+label} onClick={()=>move(1)}><Icon name="forward"/></button>
  </div>;
}

function CourseDialog({date,items,index,close}:{date:string;items:Training[];index:number;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [current,setCurrent]=useState(index);
  const course=items[current];
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog className="modal-overlay" ref={dialog} aria-labelledby="selected-day" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <div className="modal-card">
      <button className="modal-close" aria-label="닫기" onClick={close}>×</button>
      <p className="modal-eyebrow">교육 일정</p>
      <h2 id="selected-day">{fullLabel(date)}</h2>
      <div className="carousel" aria-live="polite">
        {course?<div className="sdcard">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cover" alt="" src={`https://images.unsplash.com/${course.img}?auto=format&fit=crop&w=520&h=390&q=80`}/>
          <div className="course-info">
            <div><span className={'sd-badge '+tone(course)}>{course.chapter}</span>
              <span>{trainingPast(course.date)?'지난 강좌':course.status}</span>
            </div>
            <h3>{course.title}</h3><p>{course.who}</p><p>{course.time}</p>
            <Link href={'/training/'+course.id} className="sd-apply">강좌 상세 보기</Link>
          </div>
        </div>:<p className="empty">표시할 강좌가 없습니다.</p>}
        {items.length>1&&<>
          <button className="car-nav prev" aria-label="이전" onClick={()=>setCurrent((current+items.length-1)%items.length)}>‹</button>
          <button className="car-nav next" aria-label="다음" onClick={()=>setCurrent((current+1)%items.length)}>›</button>
        </>}
      </div>
      {items.length>1&&<div className="car-dots">{items.map((t,i)=><button key={t.id} aria-label={t.title}
        className={current===i?'dot active':'dot'} onClick={()=>setCurrent(i)}/>)}</div>}
    </div>
  </dialog>;
}

function useKoreaDate(){
  const [today,setToday]=useState('');
  useEffect(()=>{
    const update=()=>setToday(todayInKorea());
    update();
    const timer=setInterval(update,60000);
    document.addEventListener('visibilitychange',update);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);};
  },[]);
  return today;
}

export function ScheduleCalendar({initialChapter}:{initialChapter?:string}){
  const today=useKoreaDate();
  const [selected,setSelected]=useState(()=>courses.find(t=>t.chapter===initialChapter)?.date??courses[0]?.date??'2026-06-01');
  const [mini,setMini]=useState(selected);
  const [view,setView]=useState<View>('month');
  const [list,setList]=useState(false);
  const [search,setSearch]=useState(false);
  const [query,setQuery]=useState('');
  const [hidden,setHidden]=useState<string[]>([]);
  const [folded,setFolded]=useState(false);
  const [popup,setPopup]=useState<{date:string;items:Training[];index:number}|null>(null);
  const drawer=useRef<HTMLDialogElement>(null);
  const days=calendarDays(selected,view);
  const available=courses.filter(t=>{
    if(initialChapter&&t.chapter!==initialChapter)return false;
    const group=categoryOf(t);
    return group?!hidden.includes(group.name):!hidden.length;
  });
  const byDate=(d:string)=>available.filter(t=>t.date===d);
  const term=query.trim().toLowerCase();
  const visible=available.filter(t=>search? [t.title,t.who,t.chapter,t.date,categoryOf(t)?.name].join(' ').toLowerCase().includes(term)
    :view==='month'?t.date.slice(0,7)===selected.slice(0,7):days.includes(t.date));
  const firstDate=available[0]?.date;
  const showList=search||list||view==='day';
  function jump(date:string){
    setSelected(date);setMini(date);setSearch(false);setQuery('');drawer.current?.close();
  }
  function open(date:string,index=0){
    setSelected(date);setMini(date);
    setPopup({date,index,items:byDate(date)});
  }
  function resetSearch(){
    setQuery('');setSearch(false);
  }
  function calendarSide(){
    return <div className="calendar-side">
      <section aria-label="미니 달력" className="mini">
        <div className="mini-tools"><strong>{monthLabel(mini)}</strong>
          <Arrows label="작은 달력 월" move={step=>setMini(advance(mini,'month',step))}/></div>
        <div className="mini-grid">
          {weekday.map(w=><span key={w}>{w}</span>)}
          {calendarDays(mini,'month',true).map(date=>
            <button key={date} aria-label={fullLabel(date)+' 선택'} aria-pressed={date===selected}
              data-dim={date.slice(0,7)!==mini.slice(0,7)} data-today={date===today} data-event={byDate(date).length>0}
              onClick={()=>jump(date)}>{dayOf(date)}</button>)}
        </div>
      </section>
      <div className="zone">대한민국 시간 <span>서울</span></div>
      <fieldset className="categories">
        <legend>교육 과정</legend>
        {categories.map(({name,color})=><label key={name}>
          <input type="checkbox" className={color} checked={!hidden.includes(name)}
            onChange={()=>setHidden(prev=>prev.includes(name)?prev.filter(c=>c!==name):[...prev,name])}/>
          {name}
        </label>)}
      </fieldset>
      <nav className="region-links" aria-label="지역별 트레이닝 캘린더">
        <h2>지역별 바로가기{initialChapter&&<Link href="/training/schedule">전체 보기</Link>}</h2>
        <div>
          {regionCalendars.map(({key,name,chapter,href})=>
            <a key={key} href={href} aria-label={name+' 트레이닝 캘린더'}
              aria-current={chapter===initialChapter?'page':undefined}>
              <Icon name="calendar"/>{name} 트레이닝<Icon name="arrow"/>
            </a>
          )}
        </div>
      </nav>
    </div>;
  }
  const empty=<div className="empty">
    <p>{search?'검색 결과가 없습니다.':'표시할 교육 일정이 없습니다.'}</p>
    {hidden.length>0&&<button onClick={()=>setHidden([])}>전체 과정 보기</button>}
    {!search&&firstDate&&<button onClick={()=>{jump(firstDate);setView('month');}}>{monthLabel(firstDate)} 강좌 보기</button>}
  </div>;
  return <div className="calendar-frame" data-folded={folded}>
    <div className="topbar" role="group" aria-label="달력 보기">
      <div className="brand-cal">
        <button className="side-toggle desktop-only" aria-label="미니 달력 표시" aria-expanded={!folded} onClick={()=>setFolded(!folded)}><Icon name="sidebar"/></button>
        <button className="side-toggle mobile-only" aria-label="미니 달력과 필터 열기" onClick={()=>drawer.current?.showModal()}><Icon name="sidebar"/></button>
        <span className="calendar-symbol" aria-hidden="true">{today?dayOf(today):dayOf(selected)}</span>
        <span className="calendar-name">캘린더</span>
      </div>
      {search?<div className="search-box">
        <Icon name="search"/>
        <input type="search" aria-label="전체 강좌 검색" autoFocus value={query} placeholder="강좌명, 챕터, 강사 검색"
          onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')resetSearch();}}/>
        <button aria-label="검색 닫기" onClick={resetSearch}><Icon name="close"/></button>
      </div>:<>
        <button className="today-btn" onClick={()=>jump(todayInKorea())}>오늘</button>
        <Arrows label={view==='month'?'달':view==='week'?'주':'날'} move={step=>jump(advance(selected,view,step))}/>
        <h2 className="period" aria-live="polite">
          <span className="long-period">{periodLabel(selected,view)}</span>
          <span className="short-period">{view==='week'?days[0].slice(5).replace('-','/')+'–'+days[6].slice(5).replace('-','/'):
            view==='day'?dayLabel(selected):monthLabel(selected)}</span>
        </h2>
        <Link className="trainer-link" href="/training/trainers" aria-label="담당 트레이너" title="담당 트레이너">
          <Icon name="trainer"/><span>담당 트레이너</span>
        </Link>
        <button className="search-btn" aria-label="강좌 검색" onClick={()=>setSearch(true)}><Icon name="search"/></button>
        <div className="view-wrap">
          <select aria-label="달력 표시 단위" value={view} onChange={e=>{setView(e.target.value as View);setList(false);}}>
            {Object.entries(labels).map(([v,label])=><option key={v} value={v}>{label}</option>)}
          </select>
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h14l-7 7z"/></svg>
        </div>
        <div className="view-switch" role="group" aria-label="일정 배치">
          <button aria-label="달력으로 보기" aria-pressed={!list&&view!=='day'} onClick={()=>{setList(false);if(view==='day')setView('month');}}><Icon name="calendar"/></button>
          <button aria-label="목록으로 보기" aria-pressed={list||view==='day'} onClick={()=>setList(true)}><Icon name="list"/></button>
        </div>
      </>}
    </div>
    <aside className="sidebar desktop-only" aria-label="달력과 교육 과정 필터">{!folded&&calendarSide()}</aside>
    <dialog className="side-drawer" ref={drawer} aria-label="날짜와 교육 과정 선택" onClick={e=>{if(e.target===e.currentTarget)drawer.current?.close();}}>
      <button className="drawer-close" aria-label="필터 닫기" onClick={()=>drawer.current?.close()}><Icon name="close"/></button>
      {calendarSide()}
    </dialog>
    <section className="cal" aria-label="교육 캘린더">
      {showList?<div className="agenda">
        <h3>{search?'검색 결과':periodLabel(selected,view)} <span>{visible.length}건</span></h3>
        {!visible.length&&empty}
        {visible.map(course=><button key={course.id} className="agenda-entry"
          onClick={()=>open(course.date,byDate(course.date).indexOf(course))}>
          <span>{dayLabel(course.date)} ({dayName(course.date)})</span>
          <span>{course.time}</span><span className={'marker '+tone(course)}/>
          <strong>{course.title}</strong><span>{course.chapter}</span>
        </button>)}
      </div>:<>
        <div className="dow-row">{weekday.map(w=><span key={w}>{w}</span>)}</div>
        <div className={view==='month'?'month-grid':'week-grid'} style={{gridTemplateRows:`repeat(${days.length/7},minmax(0,1fr))`}}>
          {days.map(date=>{
            const items=byDate(date);
            const muted=view==='month'&&date.slice(0,7)!==selected.slice(0,7);
            const label=dayLabel(date);
            return <div className="cell" key={date} data-muted={muted} data-selected={selected===date} data-today={date===today}>
              <button className="open-date" aria-label={label+' 강좌 '+items.length+'개'} aria-haspopup="dialog" onClick={()=>open(date)}>
                <span className="date-label">{dayOf(date)===1?<><span className="month-prefix">{label}</span><span className="date-short">1</span></>:dayOf(date)}</span>
                {!!items.length&&<span className={'mobile-count '+tone(items[0])}>{items.length}건</span>}
              </button>
              <div className="entries">
                {items.map((course,i)=><button key={course.id} className={'ev '+tone(course)} title={[course.title,course.time,categoryOf(course)?.name].filter(Boolean).join(' · ')}
                  onClick={()=>open(date,i)}><span className="ev-time">{course.time.slice(0,5)} </span>{course.title}</button>)}
              </div>
            </div>;
          })}
        </div>
        {!visible.length&&<div className="no-events">{empty}</div>}
      </>}
    </section>
    {popup&&<CourseDialog {...popup} close={()=>setPopup(null)}/>}
  </div>;
}
