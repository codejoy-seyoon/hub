import Link from 'next/link';
import { TRAININGS, type Training } from '@/lib/data/trainings';
import { dayLabel } from '../schedule/dates';
import s from './trainers.module.css';

export const metadata = { title: '담당 트레이너 | BNI Hub' };

// 예시 강좌에는 별도 인물 ID가 없으므로 이름과 직함을 함께 사용한다.
const byPerson = new Map<string, Training[]>();
for (const course of TRAININGS) {
  const who = course.who.trim();
  if (!who) continue;
  const courses = byPerson.get(who) ?? [];
  courses.push(course);
  byPerson.set(who, courses);
}
const profiles = Array.from(byPerson, ([who, courses]) => {
  const [name, ...role] = who.split(/\s+/);
  return {
    who, name, role: role.join(' '),
    chapters: [...new Set(courses.map(course => course.chapter))].join(' · '),
    courses: courses.sort((a, b) => a.date.localeCompare(b.date)),
  };
}).sort((a, b) => Number(b.role.includes('트레이너')) - Number(a.role.includes('트레이너')) || a.name.localeCompare(b.name, 'ko'));

export default function TrainersPage() {
  return (
    <main className={s.page}>
      <Link className={s.back} href="/training/schedule">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>
        교육 일정
      </Link>
      <h1>담당 트레이너</h1>
      <p className={s.note}>2026년 6월 예시 강좌에 등록된 트레이너와 교육 담당자입니다.</p>
      <div className={s.grid}>
        {profiles.map(({who, name, role, chapters, courses}) => (
          <article className={s.profile} key={who}>
            <div className={s.person}>
              <span className={s.initial} aria-hidden="true">{name[0]}</span>
              <div>
                <h2>{name} <span>{role}</span></h2>
                <p>{chapters}</p>
              </div>
            </div>
            <ul aria-label={name+' 담당 강좌'}>
              {courses.map(course => (
                <li key={course.id}>
                  <Link href={'/training/'+course.id}>
                    <span>{course.title}</span>
                    <time dateTime={course.date}>{dayLabel(course.date)}</time>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </main>
  );
}
