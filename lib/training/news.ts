import type {Attachment} from './calendar';
import {z} from 'zod';
const categories=['공지','이벤트','자유','Q&A'] as const;
const text=(n:number)=>z.string().trim().min(1).max(n).refine(t=>!t.includes('\0'));
const id=z.string().uuid();
export const actions=z.discriminatedUnion('action',[
  z.object({action:z.literal('create'),cat:z.enum(categories),title:text(160),body:z.string().trim().max(20000).refine(v=>!v.includes('\0')),rich:z.string().max(60000).optional(),pinned:z.boolean(),secret:z.boolean()}).strict(),
  z.object({action:z.literal('comment'),id,text:text(2000)}).strict(),
  z.object({action:z.literal('removeComment'),id,commentId:id}).strict(),
  z.object({action:z.enum(['hide','show','pin','unpin','delete','like','view']),id}).strict(),
]);
export type NewsAction=z.infer<typeof actions>;
export type Viewer={id:string;name:string;staff:boolean};
export type Comment={id:string;author:string;staff:boolean;date:string;text:string};
export type NewsRow={
  id:string;owner_id:string;author:string;staff:boolean;created_at:string;category:typeof categories[number];
  secret:boolean;pinned:boolean;revision:number;
  content:{title:string;body:string;rich?:string;attachments?:Attachment[];hidden:boolean;comments:Comment[];likes:string[];views:number};
};
export function readable(p:NewsRow,viewer:Viewer|null){
  if(!p.content)return false;
  if(viewer?.staff)return true;
  if(p.content.hidden)return false;
  if(p.secret)return viewer?.id===p.owner_id;
  return !!viewer||p.category==='공지'||p.category==='이벤트';
}
export function canWrite(a:NewsAction,viewer:Viewer,p?:NewsRow){
  if(a.action==='create')return viewer.staff||(!a.pinned&&(a.cat==='자유'||a.cat==='Q&A'));
  return !!p&&readable(p,viewer)&&(viewer.staff||['comment','like','view'].includes(a.action));
}
export function present(p:NewsRow,viewer:Viewer|null,likeKey:string){
  if(!readable(p,viewer))return null;
  const {title,body,rich,attachments,comments,hidden,likes,views}=p.content;
  return {id:p.id,title,body,rich,attachments,hidden,cat:p.category,author:p.author,staff:p.staff,secret:p.secret,pinned:p.pinned,
    date:new Date(Date.parse(p.created_at)+9*3600000).toISOString().slice(0,10),views,likes:likes.length,
    liked:!!viewer&&likes.includes(likeKey),comments:viewer?comments:[]};
}
export type NewsPost=NonNullable<ReturnType<typeof present>>;
