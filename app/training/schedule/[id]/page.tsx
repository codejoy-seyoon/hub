import {getLibraryAccess} from '@/lib/auth/hub-access';
import {notFound} from 'next/navigation';
import {readCalendar} from '@/lib/training/server';
import {onDate,eventId,programListUrl} from '@/lib/training/calendar';
import {regionCalendars} from '../regions';
import {ScheduleDetail} from './ScheduleDetail';
import '../schedule.css';

export const metadata={title:'교육 일정 상세 | BNI Hub'};

export default async function Detail({params,searchParams}:{
  params:Promise<{id:string}>;searchParams:Promise<{date?:string;region?:string;from?:string;course?:string}>;
}){
  const {id}=await params;
  if(!eventId.safeParse(id).success)notFound();
  const [schedule,query]=await Promise.all([readCalendar(),searchParams]);
  const event=schedule.initial.items.find(t=>t.id===id);
  if(!event&&!schedule.initial.unavailable)notFound();
  const region=regionCalendars.find(r=>r.key===query.region);
  const date=event&&typeof query.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(query.date)&&onDate(event,query.date)?query.date:event?.date;
  const back=query.from==='programs'?programListUrl(query.course):
    '/training/schedule'+(date?'?date='+date+(region?'&region='+region.key:''):'');
  const download=!!schedule.binding||!!event?.attachments?.some(a=>!a.image)&&(await getLibraryAccess()).allowed;
  return <ScheduleDetail download={download} id={id} {...schedule} back={back}/>;
}
