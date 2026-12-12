'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import s from './heading.module.css';

const sections=[
  ['/training','트레이닝 홈'],['/training/programs','강좌 목록'],['/training/news','교육 소식'],
  ['/training/schedule','교육 일정'],
] as const;

export function TrainingTabs(){
  const path=usePathname();
  if(path!=='/training'&&!path.startsWith('/training/'))return null;
  const active=path==='/training/trainers'||path.startsWith('/training/schedule/')?'/training/schedule':sections.find(([href])=>path===href)?.[0]??'/training/programs';
  return <nav className={s.tabs} data-training-tabs aria-label="트레이닝 내용">
    {sections.map(([href,label])=><Link href={href} key={href} aria-current={path===href?'page':active===href?'location':undefined}>{label}</Link>)}
  </nav>;
}

// 공통 Hub 헤더가 없는 독립 화면에서는 기존 상단을 유지한다.
export default function TrainingHeading(){
  const path=usePathname();
  const calendar=path==='/training/schedule';
  if(!sections.some(([href])=>path===href))return null;
  return <div className={s.heading}>
    <div className={s.title}>
      <h1>트레이닝</h1>
      {calendar?<Link className={s.calendar} href="/orders?service=training">트레이닝 주문 내역</Link>:
      <Link className={s.calendar} href="/training/schedule">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2"/></svg>
        교육 일정 보기
      </Link>}
    </div>
    <div className={s.sections} role="group" aria-label="트레이닝 내용">
      {sections.slice(0,3).map(([href,label])=><Link href={href} key={href} aria-current={path===href?'page':undefined}>{label}</Link>)}
      {calendar&&<span aria-current="page">교육 일정</span>}
    </div>
  </div>;
}
