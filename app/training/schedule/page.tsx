import "./schedule.css";
import { ScheduleCalendar } from "./ScheduleCalendar";

export const metadata = { title: "교육 일정 | BNI Hub" };

export default function SchedulePage() {
  return (
    <main className="cal-page">
      <h1 className="sr-only">교육 일정</h1>
      <ScheduleCalendar />
    </main>
  );
}
