import "./schedule.css";
import { z } from "zod";
import { readCalendar } from "@/lib/training/server";
import { regionCalendars } from "./regions";
import { ScheduleCalendar } from "./ScheduleCalendar";

export const metadata = { title: "교육 일정 | BNI Hub" };

export default async function SchedulePage({searchParams}: {searchParams: Promise<{region?: string | string[];date?:string}>}) {
  const [{region,date},schedule] = await Promise.all([searchParams,readCalendar()]);
  const initialDate=z.string().date().safeParse(date).data;
  const target = regionCalendars.find(item => item.key === region);
  if(target)schedule.initial.items=schedule.initial.items.filter(t=>t.chapter===target.chapter);
  return (
    <main className="cal-page">
      <h1 className="sr-only">교육 일정</h1>
      <ScheduleCalendar key={(target?.key ?? "all")+(initialDate??"")} initialDate={initialDate} initialChapter={target?.chapter} {...schedule} />
    </main>
  );
}
