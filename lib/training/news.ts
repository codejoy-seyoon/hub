import type {Attachment} from './calendar';
import {z} from 'zod';
const categories=['공지','이벤트','자유','Q&A'] as const;
const text=(n:number)=>z.string().trim().min(1).max(n).refine(t=>!t.includes('\0'));
const id=z.string().uuid();
const contentFields={title:text(160),body:z.string().trim().max(20000).refine(v=>!v.includes('\0')),rich:z.string().max(60000).optional()};
export const actions=z.discriminatedUnion('action',[
  z.object({action:z.literal('create'),cat:z.enum(categories),...contentFields,pinned:z.boolean(),secret:z.boolean(),audience:z.enum(['author','members']).optional()}).strict(),
  z.object({action:z.literal('edit'),id,...contentFields,edition:z.number().int().nonnegative(),keep:z.array(id).max(5)}).strict(),
  z.object({action:z.literal('comment'),id,text:text(2000)}).strict(),
  z.object({action:z.literal('editComment'),id,commentId:id,text:text(2000),edition:z.number().int().nonnegative()}).strict(),
  z.object({action:z.enum(['removeComment','hideComment','showComment']),id,commentId:id}).strict(),
  z.object({action:z.enum(['hide','show','pin','unpin','delete','like','view']),id}).strict(),
]);
export type NewsAction=z.infer<typeof actions>;
export type Viewer={id:string;name:string;staff:boolean;member:boolean;master?:boolean};
type Revision={edition?:number;editedBy?:string;editedAt?:string};
export type Comment=Revision&{id:string;ownerId?:string;author:string;staff:boolean;date:string;text:string;hidden?:boolean};
export type NewsRow={
  id:string;owner_id:string;author:string;staff:boolean;created_at:string;category:typeof categories[number];
  secret:boolean;pinned:boolean;revision:number;
  content:Revision&{audience?:'author'|'members';title:string;body:string;rich?:string;attachments?:Attachment[];hidden:boolean;comments:Comment[];likes:string[];views:number};
};
export function readable(p:NewsRow,viewer:Viewer|null){
  if(!p.content)return false;
  if(viewer?.staff)return true;
  // 감추기는 회원 공개 설정보다 우선한다. 이름 대신 로그인된 계정 번호만 대조한다.
  if(p.content.hidden||p.content.audience==='author')return !!viewer&&viewer.id===p.owner_id;
  if(p.secret)return viewer?.member===true;
  return !!viewer||p.category==='공지'||p.category==='이벤트';
}

// 일반 직원은 회원 글을 관리하고 본인이 쓴 글을 고친다. 다른 직원 글은 마스터만 관리한다.
function controls(viewer:Viewer|null,owner:string|undefined,staff:boolean){
  const own=!!viewer&&owner===viewer.id;
  const master=viewer?.staff===true&&viewer.master===true;
  return {canManage:!!viewer?.staff&&(master||own||!staff),canEdit:master||own};
}
export function canWrite(a:NewsAction,viewer:Viewer,p?:NewsRow){
  if(a.action==='create'){
    if(!a.secret&&a.audience)return false;
    if(viewer.staff)return true;
    if(a.pinned||(a.cat!=='자유'&&a.cat!=='Q&A'))return false;
    return !a.secret||a.audience==='author'||viewer.member;
  }
  if(!p||!readable(p,viewer))return false;
  if(p.content.hidden&&!viewer.staff)return a.action==='view';
  if(['comment','like','view'].includes(a.action))return true;
  if('commentId' in a){
    const target=p.content.comments.find(c=>c.id===a.commentId);
    if(!target||target.hidden&&!viewer.staff)return false;
    const permissions=controls(viewer,target.ownerId,target.staff);
    return a.action==='editComment'?permissions.canEdit:permissions.canManage;
  }
  const permissions=controls(viewer,p.owner_id,p.staff);
  return a.action==='edit'?permissions.canEdit:permissions.canManage;
}
export function present(p:NewsRow,viewer:Viewer|null,likeKey:string){
  if(!readable(p,viewer))return null;
  const {title,body,rich,attachments,comments,hidden,likes,views,edition=0,editedBy}=p.content;
  const readOnly=hidden&&!viewer?.staff;
  const locked={canManage:false,canEdit:false};
  // 이전 회원 전용 글에는 세부 공개 범위 값이 없다.
  const authorOnly=p.content.audience==='author';
  return {id:p.id,title,body,rich,attachments,hidden,authorOnly,cat:p.category,author:p.author,staff:p.staff,secret:p.secret,pinned:p.pinned,
    edition,editedBy,readOnly,...(readOnly?locked:controls(viewer,p.owner_id,p.staff)),
    date:new Date(Date.parse(p.created_at)+9*3600000).toISOString().slice(0,10),views,likes:likes.length,
    liked:!!viewer&&likes.includes(likeKey),comments:viewer?comments.filter(c=>viewer.staff||!c.hidden||c.ownerId===viewer.id)
      .map(({ownerId,...c})=>({...c,...(readOnly||c.hidden&&!viewer.staff?locked:controls(viewer,ownerId,c.staff))})):[]};
}
export type NewsPost=NonNullable<ReturnType<typeof present>>;
