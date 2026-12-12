import "./schedule.css";
import { regionCalendars } from "./regions";
import { ScheduleCalendar } from "./ScheduleCalendar";

export const metadata = { title: "교육 일정 | BNI Hub" };

export default async function SchedulePage({searchParams}: {searchParams: Promise<{region?: string | string[]}>}) {
  const {region} = await searchParams;
  const target = regionCalendars.find(item => item.key === region);
  return (
    <main className="cal-page">
      <h1 className="sr-only">교육 일정</h1>
      <ScheduleCalendar key={target?.key ?? "all"} initialChapter={target?.chapter} />
    </main>
  );
}
