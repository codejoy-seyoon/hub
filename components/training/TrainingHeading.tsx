'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import s from './heading.module.css';

const sections=[
  ['/training','전체'],['/training/programs','강좌 목록'],['/training/news','교육 소식'],
] as const;

export default function TrainingHeading(){
  const path=usePathname();
  const calendar=path==='/training/schedule';
  if(!calendar&&!sections.some(([href])=>path===href))return null;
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
      {sections.map(([href,label])=><Link href={href} key={href} aria-current={path===href?'page':undefined}>{label}</Link>)}
      {calendar&&<span aria-current="page">교육 일정</span>}
    </div>
  </div>;
}
