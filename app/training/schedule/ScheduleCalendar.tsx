"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { regionCalendars } from "./regions";
import { useRouter } from 'next/navigation';
import { attendees,calendarLabel,categories,onDate,type Draft,type CalendarData,type CalendarEvent,type ScheduleRecord } from '@/lib/training/calendar';
import { useSchedule } from './useSchedule';
import {DraftList} from './EditorTools';
import { EventEditor } from './EventEditor';
import { advance, calendarDays, dayLabel, dayName, dayOf, fullLabel, monthLabel, periodLabel, todayInKorea, weekday, type View } from "./dates";

const tone=(t:CalendarEvent)=>categories.find(c=>c.name===t.course)?.color??'c-neutral';
const linkTo=(course:CalendarEvent,date:string,region?:string)=>'/training/schedule/'+course.id+'?date='+date+(region?'&region='+region:'');
const labels = {month:'월',week:'주',day:'일'};
const glyphs = {
  trainer:'M5 4H19A2 2 0 0 1 21 6V18A2 2 0 0 1 19 20H5A2 2 0 0 1 3 18V6A2 2 0 0 1 5 4ZM11 10A2 2 0 1 1 7 10A2 2 0 1 1 11 10ZM6 16C6 12.8 12 12.8 12 16M15 10H18M15 14H17',
  arrow:'M5 12h14m-6-6 6 6-6 6',
  sidebar:'M4 4H20V20H4ZM10 4V20',
  calendar:'M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7M8 14H10M14 14H16M8 17H10',
  calendarPlus:'M5 5H19A2 2 0 0 1 21 7V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V7A2 2 0 0 1 5 5ZM7 3V7M17 3V7M3 10H21M9 15.5H15M12 12.5V18.5',
  draft:'M9 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H15A2 2 0 0 1 17 5V8M7 8H13M7 12H10M12 21L12.7 17.6L19.4 10.9A1.4 1.4 0 0 1 21.4 10.9L22.1 11.6A1.4 1.4 0 0 1 22.1 13.6L15.4 20.3Z',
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

function DayDialog({date,items,data,region,close}:{date:string;items:CalendarEvent[];data:CalendarData;region?:string;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=dialog.current!;el.showModal();return ()=>el.close();},[]);
  return <dialog className="modal-overlay" ref={dialog} aria-labelledby="selected-day" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <div className="modal-card">
      <button className="modal-close" aria-label="닫기" onClick={close}>×</button>
      <p className="modal-eyebrow">교육 일정</p>
      <h2 id="selected-day">{fullLabel(date)}</h2>
      {items.length?items.map(item=><Link key={item.id} className={'day-item '+tone(item)} href={linkTo(item,date,region)}>
        {calendarLabel(item,attendees(data,item.id))}
      </Link>):<p className="empty">등록된 일정이 없습니다.</p>}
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

export function ScheduleCalendar({initialChapter,initial,binding,initialDate}:{initialChapter?:string;initial:CalendarData;binding?:string;initialDate?:string}){
  const router=useRouter();
  const {data,apply}=useSchedule(initial);
  const courses=data.items;
  const region=regionCalendars.find(r=>r.chapter===initialChapter)?.key;
  const today=useKoreaDate();
  const [selected,setSelected]=useState(()=>initialDate??(binding||courses.some(t=>t.revision>0)?todayInKorea():courses.find(t=>t.chapter===initialChapter)?.date??courses[0]?.date??todayInKorea()));
  const [mini,setMini]=useState(selected);
  const [view,setView]=useState<View>('month');
  const [list,setList]=useState(false);
  const [search,setSearch]=useState(false);
  const [query,setQuery]=useState('');
  const [hidden,setHidden]=useState<string[]>([]);
  const [folded,setFolded]=useState(false);
  const [popup,setPopup]=useState<{date:string;edit:boolean;draft?:Draft}|null>(null);
  const [drafts,setDrafts]=useState(false);
  const [hover,setHover]=useState<{text:string;left:number;top:number}|null>(null);
  const [notice,setNotice]=useState('');
  useEffect(()=>{if(notice){const timer=setTimeout(()=>setNotice(''),3500);return ()=>clearTimeout(timer);}},[notice]);
  const drawer=useRef<HTMLDialogElement>(null);
  const days=calendarDays(selected,view);
  const available=courses.filter(t=>{
    if(initialChapter&&t.chapter!==initialChapter)return false;
    return !hidden.includes(t.course);
  });
  const byDate=(d:string)=>available.filter(t=>onDate(t,d));
  const term=query.trim().toLowerCase();
  const visible=available.filter(t=>search? [t.title,t.who,t.chapter,t.date,t.course,t.place].join(' ').toLowerCase().includes(term)
    :view==='month'?t.date.slice(0,7)<=selected.slice(0,7)&&t.endDate.slice(0,7)>=selected.slice(0,7):days.some(day=>onDate(t,day)));
  const labelOf=(t:CalendarEvent)=>calendarLabel(t,attendees(data,t.id));
  const firstDate=available[0]?.date;
  const showList=search||list||view==='day';
  function jump(date:string){
    setSelected(date);setMini(date);setSearch(false);setQuery('');drawer.current?.close();
  }
  function open(date:string,edit=!!binding){
    setHover(null);jump(date);
    const items=byDate(date);
    if(!edit&&items.length===1)router.push(linkTo(items[0],date,region));
    else setPopup({date,edit});
  }
  function saved(row:ScheduleRecord){
    apply(row);setPopup(null);
    if(row.content){
      const event=row.content;
      jump(event.date);
      setHidden(prev=>prev.filter(c=>c!==event.course));
      if(initialChapter&&event.chapter!==initialChapter)router.push('/training/schedule?date='+event.date);
    }
    setNotice(row.revision>1?'수정 사항을 저장했습니다.':'일정을 등록했습니다.');
    router.refresh();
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
        <div className="calendar-actions">
          <Link className="trainer-link" href="/training/trainers" aria-label="담당 트레이너" title="담당 트레이너">
            <Icon name="trainer"/><span>담당 트레이너</span>
          </Link>
          {binding&&<div className="staff-tools">
            <button className="add-event" aria-label="일정등록" title="일정등록" onClick={()=>open(selected)}>
              <Icon name="calendarPlus"/><span>일정등록</span>
            </button>
            <button className="draft-btn" aria-label="내 임시저장" title="내 임시저장" onClick={()=>setDrafts(true)}>
              <Icon name="draft"/><span>내 임시저장</span>
            </button>
          </div>}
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
        {visible.map(course=><Link key={course.id} className="agenda-entry" href={linkTo(course,course.date,region)}>
          <span>{dayLabel(course.date)} ({dayName(course.date)})</span>
          <span className={'marker '+tone(course)}/><strong>{labelOf(course)}</strong>
        </Link>)}
      </div>:<>
        <div className="dow-row">{weekday.map(w=><span key={w}>{w}</span>)}</div>
        <div className={view==='month'?'month-grid':'week-grid'} style={{gridTemplateRows:`repeat(${days.length/7},minmax(0,1fr))`}}>
          {days.map(date=>{
            const items=byDate(date);
            const muted=view==='month'&&date.slice(0,7)!==selected.slice(0,7);
            const label=dayLabel(date);
            return <div className="cell" key={date} data-muted={muted} data-selected={selected===date} data-today={date===today}>
              <button className="open-date" aria-label={label+' 강좌 '+items.length+'개'+(binding?' 일정 추가':'')} aria-haspopup={binding||items.length!==1?'dialog':undefined} onClick={()=>open(date)}>
                <span className="date-label">{dayOf(date)===1?<><span className="month-prefix">{label}</span><span className="date-short">1</span></>:dayOf(date)}</span>
              </button>
              {!!items.length&&<button className={'mobile-count '+tone(items[0])} aria-label={label+' 일정 '+items.length+'건 보기'}
                onClick={()=>open(date,false)}>{items.length}건</button>}
              <div className="entries">
                {items.map(course=><Link prefetch={false} key={course.id} className={'ev '+tone(course)} title={labelOf(course)}
                  onPointerEnter={e=>{
                    if(e.pointerType!=='mouse')return;
                    const box=e.currentTarget.getBoundingClientRect();
                    setHover({text:labelOf(course),left:Math.max(10,Math.min(innerWidth-490,box.left)),top:box.bottom+52<innerHeight?box.bottom+5:box.top-46});
                  }} onPointerLeave={()=>setHover(null)} onClick={()=>setHover(null)}
                  href={linkTo(course,date,region)}>{labelOf(course)}</Link>)}
              </div>
            </div>;
          })}
        </div>
        {!binding&&!visible.length&&<div className="no-events">{empty}</div>}
      </>}
    </section>
    {hover&&<span aria-hidden className="cal-hover" style={{left:hover.left,top:hover.top}}>{hover.text}</span>}
    {binding&&drafts&&<DraftList binding={binding} close={()=>setDrafts(false)}
      open={draft=>{setDrafts(false);setPopup({date:draft.content.date||selected,edit:true,draft});}}/>}
    {popup&&(binding&&popup.edit?<EventEditor date={popup.date} binding={binding} counts={data.counts} chapter={initialChapter} dayItems={byDate(popup.date)}
      draft={popup.draft} count={popup.draft?.content.target?attendees(data,popup.draft.content.target.id):0}
      onDraft={()=>{setPopup(null);setNotice('임시저장했습니다. 달력 상단의 내 임시저장에서 이어 쓰세요.');}}
      trainers={[...new Set(courses.map(t=>t.who).filter(Boolean))]} close={()=>setPopup(null)} saved={saved}/>:
      <DayDialog date={popup.date} items={byDate(popup.date)} data={data} region={region} close={()=>setPopup(null)}/>)}
    {(notice||data.unavailable)&&<p role="status" className="cal-status">{notice||'최신 일정을 불러오지 못했습니다. 다시 연결하고 있습니다.'}</p>}
  </div>;
}
