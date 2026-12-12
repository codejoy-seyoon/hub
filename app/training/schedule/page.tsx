import "./schedule.css";
import { ScheduleCalendar } from "./ScheduleCalendar";

export const metadata = { title: "교육 일정 | BNI Hub" };

export default function SchedulePage() {
  return (
    <main className="cal-page">
        <p className="data-note text-sm text-slate-600">2026년 6월 교육 자료입니다. <a href="/training/news" className="underline underline-offset-4">교육 소식 확인</a></p>
        <ScheduleCalendar />
    </main>
  );
}
