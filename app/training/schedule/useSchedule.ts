'use client';
import {useEffect,useRef,useState} from 'react';
import {mergeEvents,type CalendarData,type ScheduleRecord} from '@/lib/training/calendar';

export function useSchedule(initial:CalendarData){
  const [data,setData]=useState(initial);
  const revision=useRef(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function refresh(){
      if(document.hidden)return;
      const version=++revision.current;
      try {
        const response=await fetch('/api/training/schedule',{cache:'no-store',signal:controller.signal});
        if(!response.ok)throw new Error();
        const next:CalendarData=await response.json();
        if(version===revision.current)setData(next);
      }catch{
        if(!controller.signal.aborted&&version===revision.current)setData(prev=>({...prev,counts:null,unavailable:true}));
      }
    }
    const timer=window.setInterval(refresh,15000);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);};
  },[]);
  function apply(row:ScheduleRecord){
    revision.current++;
    setData(prev=>({...prev,items:mergeEvents(prev.items,[row])}));
  }
  return {data,apply};
}
