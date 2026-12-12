import "./schedule.css";
import { ScheduleCalendar } from "./ScheduleCalendar";

export const metadata = { title: "BNI 코리아 | Schedule — 2026년 6월" };


export default function SchedulePage() {
  return (
    <>
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap"
        rel="stylesheet"
      />
      <main className="cal-page mx-auto max-w-6xl px-4 pt-5 pb-14 sm:px-5">
        <p className="text-sm text-slate-600">2026년 6월 교육 자료입니다. <a href="/training/news" className="underline underline-offset-4">교육 소식 확인</a></p>
        <ScheduleCalendar />
      </main>
    </>
  );
}
