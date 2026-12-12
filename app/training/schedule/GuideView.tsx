import {createElement,type ReactNode} from 'react';
import type {RichNode} from '@/lib/training/calendar';
import s from './guide.module.css';

const tags:Record<string,string>={paragraph:'p',bulletList:'ul',orderedList:'ol',listItem:'li',tableRow:'tr',tableHeader:'th',tableCell:'td'};
function render(n:RichNode,i:number):ReactNode{
  if(n.type==='text'){
    let text:ReactNode=n.text;
    for(const mark of n.marks??[]){
      if(mark.type==='link')text=<a href={String(mark.attrs?.href)} target="_blank" rel="noopener noreferrer">{text}</a>;
      if(mark.type==='bold')text=<strong>{text}</strong>;
      if(mark.type==='italic')text=<em>{text}</em>;
      if(mark.type==='underline')text=<u>{text}</u>;
      if(mark.type==='strike')text=<s>{text}</s>;
      if(mark.type==='textStyle')text=<span style={{color:String(mark.attrs?.color??'inherit')}}>{text}</span>;
    }
    return <span key={i}>{text}</span>;
  }
  if(n.type==='hardBreak')return <br key={i}/>;
  const inner=n.content?.map(render);
  if(n.type==='table')return <table key={i}><tbody>{inner}</tbody></table>;
  if(n.type==='doc')return <div className={s.prose}>{inner}</div>;
  return createElement(tags[n.type]??'span',{key:i,style:{textAlign:n.attrs?.textAlign}},inner);
}
export function GuideView({rich}:{rich:string}){return render(JSON.parse(rich),0);}
