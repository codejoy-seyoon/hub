// 강좌 날짜는 한국 달력의 날짜다. 브라우저의 현지 시간대와 무관하게 더하고 뺀다.
export type View = 'month' | 'week' | 'day';
export const weekday = ['일','월','화','수','목','금','토'];
export const todayInKorea = (now = Date.now()) => new Date(now + 9*3600000).toISOString().slice(0,10);
const date = (key:string) => new Date(key + 'T00:00:00Z');
const keyOf = (value:Date) => value.toISOString().slice(0,10);
export const dayOf = (key:string) => Number(key.slice(8));
export const monthOf = (key:string) => Number(key.slice(5,7));
export const dayName = (key:string) => weekday[date(key).getUTCDay()];
export const monthLabel = (key:string) => key.slice(0,4)+'년 '+monthOf(key)+'월';
export const dayLabel = (key:string) => monthOf(key)+'월 '+dayOf(key)+'일';
export const fullLabel = (key:string) => key.slice(0,4)+'년 '+dayLabel(key)+' ('+dayName(key)+')';

export function advance(key:string,view:View,step:number) {
  const d = date(key);
  if(view==='month'){
    const n=d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth()+step+1,0);
    d.setUTCDate(Math.min(n,d.getUTCDate()));
  } else {
    d.setUTCDate(d.getUTCDate()+step*(view==='week'?7:1));
  }
  return keyOf(d);
}

export function calendarDays(key:string,view:View,mini=false){
  if(view==='day')return [key];
  const start = view==='week'?key:key.slice(0,8)+'01';
  const offset = date(start).getUTCDay();
  const days = dayOf(advance(advance(start,'month',1),'day',-1));
  const length = view==='week'?7:mini?42:Math.ceil((days+offset)/7)*7;
  return Array.from({length},(_,i)=>advance(start,'day',i-offset));
}

export function periodLabel(key:string,view:View){
  if(view==='month')return monthLabel(key);
  if(view==='day')return monthLabel(key)+' '+dayOf(key)+'일';
  const days=calendarDays(key,'week');
  const year=days[0].slice(0,4);
  const short=(k:string)=>monthOf(k)+'/'+dayOf(k);
  const suffix=days[6].startsWith(year)?'':days[6].slice(0,4)+'.';
  return year+'년 '+short(days[0])+' – '+suffix+short(days[6]);
}
