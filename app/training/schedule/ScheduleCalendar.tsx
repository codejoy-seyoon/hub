"use client";

import Link from 'next/link';
import {useState} from 'react';
import {TRAININGS} from '@/lib/data/trainings';

const weekdays=['일','월','화','수','목','금','토'];
const modes=['월','주','일'] as const;
const dates=[...TRAININGS].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time));
const month=dates[0]?.date.slice(0,7);
const [year,num]=month?.split('-').map(Number)??[0,0];
const first=new Date(Date.UTC(year,num-1,1)).getUTCDay();
const last=new Date(Date.UTC(year,num,0)).getUTCDate();
const days=Array.from({length:Math.ceil((last+first)/7)*7},(_,i)=>i-first+1);
const sessions=dates.filter(t=>t.date.startsWith(month+'-'));

export function ScheduleCalendar(){
  const [view,setView]=useState<typeof modes[number]>('월');
  const [selected,select]=useState(sessions[0]?.day??1);
  if(!sessions.length)return <p>등록된 교육 일정이 없습니다.</p>;
  const weekStart=Math.floor((first+selected-1)/7)*7;
  const cells=view==='월'?days:days.slice(weekStart,weekStart+7);
  const visible=sessions.filter(t=>view==='주'?cells.includes(t.day):t.day===selected);
  const title=view==='주'?Math.max(cells[0],1)+'일 – '+Math.min(cells[6],last)+'일':selected+'일 ('+weekdays[(first+selected-1)%7]+')';
  return <section className="schedule" aria-label="교육 달력">
    <div className="calendar-tools">
      <h2>{year}년 {num}월</h2>
      <div role="group" aria-label="달력 보기">
        {modes.map(mode=><button type="button" key={mode} aria-pressed={view===mode}
          onClick={()=>setView(mode)}>{mode}</button>)}
      </div>
    </div>
    {view!=='월'&&<div className="date-controls">
      <button type="button" aria-label={view==='주'?'이전 주':'이전 날'}
        disabled={view==='주'?weekStart===0:selected===1}
        onClick={()=>select(Math.max(1,selected-(view==='주'?7:1)))}>‹</button>
      <strong>{title}</strong>
      <button type="button" aria-label={view==='주'?'다음 주':'다음 날'}
        disabled={view==='주'?weekStart+7>=days.length:selected===last}
        onClick={()=>select(Math.min(last,selected+(view==='주'?7:1)))}>›</button>
    </div>}
    {view!=='일'&&<div className="calendar-grid">
      {weekdays.map(d=><b key={d}>{d}</b>)}
      {cells.map(d=>{
        if(d<1||d>last)return <span className="blank" aria-hidden="true" key={d}/>;
        const list=sessions.filter(t=>t.day===d);
        return <button type="button" key={d} aria-pressed={selected===d} aria-label={num+'월 '+d+'일 강좌 '+list.length+'개'}
          onClick={()=>{select(d);if(view==='주')setView('일');}}>
          <span className="date-number">{d}</span>
          {list.length>0&&<span className="date-count">{list.length}건</span>}
          {list.map(t=><span key={t.id} className="date-class">{t.title}</span>)}
        </button>;
      })}
    </div>}
    <div className="schedule-list" aria-live="polite">
      <h3>{num}월 {title} <span>강좌 {visible.length}개</span></h3>
      {visible.map(t=><Link key={t.id} href={'/training/'+t.id}>
        <span><b>{t.title}</b><small>{view==='주'?t.day+'일 · ':''}{t.time} · {t.chapter}</small></span>
        <span aria-hidden="true">›</span>
      </Link>)}
      {!visible.length&&<p>해당 날짜에 등록된 강좌가 없습니다.</p>}
    </div>
  </section>;
}
