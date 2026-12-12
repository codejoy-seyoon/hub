'use client';

import {useEffect,useRef} from 'react';
import s from './heading.module.css';

type Props={
  label:string;
  options:{key:string;name:string}[];
  value:string;
  onSelect:(key:string)=>void;
};

export function TrainingFilters({label,options,value,onSelect}:Props){
  const tabs=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const row=tabs.current;
    const active=row?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if(!row||!active)return;
    const center=()=>{
      row.scrollLeft=active.offsetLeft+(active.offsetWidth-row.clientWidth)/2;
    };
    center();
    const observer=new ResizeObserver(center);
    observer.observe(row);
    return ()=>observer.disconnect();
  },[value]);
  return <div className={s.filterTabs} ref={tabs} role="group" aria-label={label}>
    {options.map(({key,name})=><button key={key} type="button" aria-pressed={value===key}
      onClick={()=>onSelect(key)}>{name}</button>)}
  </div>;
}
