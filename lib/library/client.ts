import type { LibraryPost } from './model';

async function request(binding:string,query:string,body?:FormData,signal?:AbortSignal) {
  const response=await fetch('/api/library'+query,{
    method:body?'POST':'GET',body,signal,cache:'no-store',headers:{'x-library-account':binding}
  });
  const value=await response.json().catch(()=>null);
  if(!response.ok||!value)throw new Error(value?.error||'연결을 확인하고 다시 시도해 주세요.');
  return value;
}
export async function loadShared(binding:string,signal:AbortSignal) {
  const posts:LibraryPost[]=[];
  let after:string|null=null;
  do{
    const result=await request(binding,after?'?after='+encodeURIComponent(after):'',undefined,signal);
    posts.push(...result.posts);
    after=result.after;
  }while(after);
  return posts;
}
export async function saveShared(binding:string,post:LibraryPost):Promise<LibraryPost>{
  const {title,blocks,tags,channel,draft,revision,id,attachments}=post;
  const form=new FormData();
  const keep=attachments.filter(f=>!f.blob).map(f=>f.id);
  form.set('payload',JSON.stringify({title,blocks,tags,channel,draft,keep,...(revision?{id,revision}:{})}));
  for(const f of attachments)if(f.blob)form.append('files',f.blob,f.name);
  const result=await request(binding,'',form);
  if(!result.post?.mine)throw new Error('저장 결과를 확인할 수 없습니다. 목록을 다시 확인해 주세요.');
  return result.post;
}
