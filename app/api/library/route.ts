import { createClient } from '@supabase/supabase-js';
import { libraryContext } from '@/lib/library/server';
import { libraryTarget, planSave, submission, uuid, visiblePost, type Actor, type RecordRow } from '@/lib/library/sharing';

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});
const failure=(error:string,status:number)=>json({error},status);
const missing=()=>failure('자료를 찾을 수 없습니다.',404);
const unavailable=()=>failure('자료실과 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',503);
const conflict=()=>failure('다른 화면에서 자료가 수정됐습니다. 작성 내용을 복사한 뒤 새로고침해 주세요.',409);
const invalid=()=>failure('제목과 내용을 확인해 주세요. 본문은 총 10만 자까지 작성할 수 있습니다.',400);
const path=(actor:Actor,post:string,file:string)=>[actor.realm,post,file].join('/');

async function authorize(request:Request,download=false) {
  const target=libraryTarget(process.env);
  if(!target)return missing();
  const {actor,binding,access}=await libraryContext();
  if(!actor)return failure('로그인과 멤버 자격을 다시 확인해 주세요.',access&&!access.allowed&&access.reason==='login_required'?401:403);
  if(!/^[a-zA-Z0-9_-]{1,128}$/.test(actor.id))return unavailable();
  if(!download && request.headers.get('x-library-account')!==binding)
    return failure('로그인 계정이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.',409);
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.HUB_SUPABASE_SECRET_KEY!,{
    auth:{persistSession:false,autoRefreshToken:false}
  });
  if(actor.realm!==target.realm&&!(target.testing&&actor.realm==='hotfix-43r02'))return missing();
  const {table,bucket}=target;
  if(!target.testing&&(download||request.method==='POST')){
    const result=await db.storage.getBucket(bucket);
    if(result.error||result.data?.public!==false)return unavailable();
  }
  return {actor,db,table,bucket};
}

export async function GET(request:Request) {
  try {
    const query=new URL(request.url).searchParams;
    const download=query.has('post')||query.has('file');
    const context=await authorize(request,download);
    if(context instanceof Response)return context;
    const {db,actor,table,bucket}=context;
    const readable=db.from(table).select('*').eq('realm',actor.realm)
      .or('draft.eq.false,owner_id.eq.'+actor.id);
    if(download){
      const post=uuid.safeParse(query.get('post')),file=uuid.safeParse(query.get('file'));
      if(!post.success||!file.success)return missing();
      const {data,error}=await readable.eq('id',post.data).maybeSingle();
      if(error)return unavailable();
      const record=data ? visiblePost(actor,data as RecordRow) : null;
      const attached=record?.attachments.find(item=>item.id===file.data);
      if(!attached)return missing();
      const blob=await db.storage.from(bucket).download(path(actor,post.data,file.data));
      if(blob.error||!blob.data)return unavailable();
      return new Response(blob.data,{headers:{...headers,'Content-Type':'application/octet-stream',
        'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(attached.name).replace(/'/g,'%27'),
        'Content-Security-Policy':"default-src 'none'; sandbox"}});
    }
    const after=query.get('after');
    if(after&&!uuid.safeParse(after).success)return invalid();
    if(after)readable.gt('id',after);
    const {data,error}=await readable.order('id').limit(26);
    if(error||!data)return unavailable();
    const rows=data.slice(0,25) as RecordRow[];
    return json({posts:rows.map(row=>visiblePost(actor,row)).filter(Boolean),after:data.length>25?rows[24].id:null});
  }catch{return unavailable();}
}

export async function POST(request:Request) {
  if(request.headers.get('origin')!==new URL(request.url).origin)return failure('요청 출처를 확인해 주세요.',403);
  if(!request.headers.get('content-type')?.startsWith('multipart/form-data'))return invalid();
  const length=Number(request.headers.get('content-length'));
  if(!length||length>22*1024*1024)return failure('한 번에 20MB까지 첨부할 수 있습니다.',413);
  try{
    const context=await authorize(request);
    if(context instanceof Response)return context;
    const {db,actor,table,bucket}=context;
    const form=await request.formData().catch(()=>null);
    const raw=form?.get('payload');
    if(!form||typeof raw!=='string'||raw.length>650000)return invalid();
    let parsed;
    try{parsed=submission.safeParse(JSON.parse(raw));}catch{return invalid();}
    if(!parsed.success)return invalid();
    const input=parsed.data;
    const files=form.getAll('files');
    if(!files.every((file):file is File=>typeof file!=='string'))return invalid();
    let previous:RecordRow|null=null;
    if(input.id){
      const {data,error}=await db.from(table).select('*').eq('realm',actor.realm)
        .eq('owner_id',actor.id).eq('id',input.id).maybeSingle();
      if(error)return unavailable();
      previous=data as RecordRow|null;
    }
    const plan=planSave(actor,input,previous,files);
    if(plan.error)return failure(plan.error,plan.status);
    const {id,added,changes}=plan;
    // 파일은 매번 새 경로에 올린다. 저장에 실패하거나 교체한 파일은 글에서 접근할 수 없다.
    for(const [i,file] of files.entries()){
      const {error}=await db.storage.from(bucket).upload(path(actor,id,added[i].id),await file.arrayBuffer(),{
        contentType:'application/octet-stream',upsert:false
      });
      if(error)return failure('첨부파일을 저장하지 못했습니다. 다시 시도해 주세요.',503);
    }
    const write=previous
      ? db.from(table).update(changes).eq('realm',actor.realm).eq('owner_id',actor.id).eq('id',id).eq('revision',previous.revision)
      : db.from(table).insert({...changes,id,realm:actor.realm,owner_id:actor.id,author_name:actor.name});
    const {data,error}=await write.select('*').maybeSingle();
    if(error)return unavailable();
    if(!data)return conflict();
    return json({post:visiblePost(actor,data as RecordRow)});
  }catch{return unavailable();}
}
