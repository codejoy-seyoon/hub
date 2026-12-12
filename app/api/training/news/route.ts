import {actions,canWrite,present,type NewsRow} from '@/lib/training/news';
import {newsContext} from '@/lib/training/news-server';

import {readPayload,saveAttachments} from '@/lib/training/uploads';
import {richText} from '@/lib/training/calendar';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
const fail=(error:string,status:number)=>Response.json({error},{headers,status});
const unavailable=()=>fail('저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',503);

export async function POST(req:Request){
  if(req.headers.get('origin')!==new URL(req.url).origin)return fail('요청 출처를 확인해 주세요.',403);
  try{
    const {store,viewer,key,binding}=await newsContext();
    if(!store||!viewer||!binding||req.headers.get('x-news-account')!==binding)return fail('멤버 로그인 상태를 확인해 주세요.',403);
    const request=await readPayload(req);
    if(request instanceof Response)return request;
    const input=actions.safeParse(request.payload);
    if(!input.success)return fail('제목과 내용을 확인해 주세요.',400);
    const a=input.data;
    if(a.action!=='create'&&a.action!=='edit'&&request.uploads.length)return fail('글을 등록할 때만 첨부할 수 있습니다.',400);
    const table=store.db.from(store.news);
    const forbidden=()=>fail('이 작업을 할 권한이 없습니다.',403);
    const conflict=()=>fail('다른 사람이 먼저 수정했습니다. 작성한 내용을 복사하고 다시 열어 주세요.',409);
    const {uploads}=request;
    const destination=store;
    async function prepare(input:Extract<typeof a,{action:'create'|'edit'}>,original?:NewsRow){
      const kept=input.action==='edit'?original?.content.attachments?.filter(f=>input.keep.includes(f.id))??[]:[];
      if(input.action==='edit'&&kept.length!==input.keep.length)return fail('첨부파일을 다시 확인해 주세요.',400);
      if(!input.body&&!uploads.length&&!kept.length)return fail('내용을 작성하거나 이미지 또는 파일을 첨부해 주세요.',400);
      const rich=richText.optional().safeParse(input.rich);
      if(!rich.success)return fail('본문 서식과 링크를 확인해 주세요.',400);
      const attachments=await saveAttachments(destination,uploads,kept);
      if(attachments instanceof Response)return attachments;
      return {body:input.body,rich:rich.data,attachments,title:input.title};
    }
    if(a.action==='create'){
      if(!canWrite(a,viewer))return forbidden();
      const prepared=await prepare(a);
      if(prepared instanceof Response)return prepared;
      const {data,error}=await table.insert({id:crypto.randomUUID(),owner_id:viewer.id,author:viewer.name,staff:viewer.staff,
        category:a.cat,pinned:a.pinned,secret:a.secret,content:{...prepared,audience:a.secret?(a.audience??'members'):undefined,comments:[],likes:[],views:0,hidden:false}})
        .select('*').single();
      if(error||!data)return unavailable();
      return Response.json(present(data,viewer,key),{status:201,headers});
    }
    const found=await table.select('*').eq('id',a.id).not('content','is',null).maybeSingle();
    if(found.error)return unavailable();
    const row=found.data as NewsRow|null;
    if(!row||!canWrite(a,viewer,row))return forbidden();
    const c=row.content;
    const editInfo={editedBy:viewer.name,editedAt:new Date().toISOString()};
    switch(a.action){
      case 'edit':{
        if((c.edition??0)!==a.edition)return conflict();
        const prepared=await prepare(a,row);
        if(prepared instanceof Response)return prepared;
        Object.assign(c,prepared,editInfo,{edition:a.edition+1});
        break;
      }
      case 'editComment':case 'hideComment':case 'showComment':{
        const target=c.comments.find(item=>item.id===a.commentId);
        if(!target)return conflict();
        if(a.action==='editComment'){
          if((target.edition??0)!==a.edition)return conflict();
          Object.assign(target,editInfo,{text:a.text,edition:a.edition+1});
        }else target.hidden=a.action==='hideComment';
        break;
      }
      case 'view': c.views++;break;
      case 'pin':case 'unpin':row.pinned=a.action==='pin';break;
      case 'hide':case 'show':c.hidden=a.action==='hide';break;
      case 'comment':
        c.comments.push({id:crypto.randomUUID(),ownerId:viewer.id,author:viewer.name,staff:viewer.staff,text:a.text,
          date:new Date(Date.now()+9*3600000).toISOString().slice(0,10)});break;
      case 'removeComment':c.comments=c.comments.filter(item=>item.id!==a.commentId);break;
      case 'like':c.likes=c.likes.includes(key)?c.likes.filter(id=>id!==key):[...c.likes,key];break;
      case 'delete':break;
    }
    const {error,data}=await table.update({content:a.action==='delete'?null:c,revision:row.revision+1,pinned:row.pinned})
      .eq('id',a.id).eq('revision',row.revision).not('content','is',null).select('*').maybeSingle();
    if(error)return unavailable();
    if(!data)return fail('다른 변경이 있었습니다. 다시 시도해 주세요.',409);
    return Response.json(a.action==='delete'?null:present(data,viewer,key),{headers});
  }catch{return unavailable();}
}
