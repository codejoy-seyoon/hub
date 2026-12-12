'use client';
import {useEffect,useRef,useState} from 'react';
import {mergeEvents,type CalendarData,type ScheduleRecord} from '@/lib/training/calendar';

export function useSchedule(initial:CalendarData,refreshEnabled=true){
  const [data,setData]=useState(initial);
  const revision=useRef(0);
  async function reload(signal?:AbortSignal){
      if(document.hidden)return;
      const version=++revision.current;
      try {
        const response=await fetch('/api/training/schedule',{cache:'no-store',signal});
        if(!response.ok)throw new Error();
        const next:CalendarData=await response.json();
        if(version===revision.current){setData(next);return next;}
      }catch{
        if(!signal?.aborted&&version===revision.current)setData(prev=>({...prev,counts:null,unavailable:true}));
      }
    }
  useEffect(()=>{
    if(!refreshEnabled)return;
    const controller=new AbortController();
    const refresh=()=>void reload(controller.signal);
    const timer=window.setInterval(refresh,15000);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('focus',refresh);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);};
  },[refreshEnabled]);
  function apply(row:ScheduleRecord){
    revision.current++;
    setData(prev=>({...prev,items:mergeEvents(prev.items,[row])}));
  }
  return {data,apply,reload};
}
