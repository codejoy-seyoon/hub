import 'server-only';
import {attachments,fileIssue,imageMime,maxBytes,type Attachment} from './calendar';
import type {scheduleStore} from './server';

type Store=NonNullable<ReturnType<typeof scheduleStore>>;
const fail=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}});
const bad=()=>fail('입력한 내용과 첨부파일을 확인해 주세요.',400);

export async function readPayload(request:Request){
  const length=Number(request.headers.get('content-length'));
  const mime=request.headers.get('content-type')?.split(';')[0];
  if(!length||length>maxBytes+262144)return fail('한 번에 총 20MB까지 첨부할 수 있습니다.',413);
  let raw:string;
  const uploads:{file:File;image:boolean}[]=[];
  if(mime==='multipart/form-data'){
    const form=await request.formData().catch(()=>null);
    const json=form?.get('payload');
    if(!form||typeof json!=='string')return bad();
    raw=json;
    for(const [key,file] of form){
      if(key==='payload')continue;
      if(typeof file==='string'||!['image','file'].includes(key))return bad();
      const issue=fileIssue(file.name,file.size,key==='image');
      if(issue)return fail(issue,400);
      uploads.push({file,image:key==='image'});
    }
  }else if(mime==='application/json'&&length<=262144)raw=await request.text();
  else return fail('요청 형식을 확인해 주세요.',415);
  if(raw.length>240000)return bad();
  try{return {payload:JSON.parse(raw),uploads};}catch{return bad();}
}

export async function saveAttachments(store:Store,uploads:{file:File;image:boolean}[],files:Attachment[]=[]){
  if(!uploads.length)return files;
  if(uploads.length+files.length>5||[...files,...uploads.map(u=>u.file)].reduce((n,f)=>n+f.size,0)>maxBytes)
    return fail('첨부는 총 5개, 합계 20MB까지 가능합니다.',413);
  const bucket=await store.db.storage.getBucket(store.bucket);
  if(bucket.error||bucket.data?.public!==false)return fail('비공개 첨부 저장소를 확인해 주세요.',503);
  const added:Attachment[]=[];
  for(const {file,image} of uploads){
    const type=image?imageMime(new Uint8Array(await file.slice(0,12).arrayBuffer())):null;
    if(image&&!type)return fail('올바른 JPG, PNG, GIF, WEBP 이미지인지 확인해 주세요.',400);
    added.push({id:crypto.randomUUID(),name:file.name,size:file.size,image:type});
  }
  if(!attachments.safeParse([...files,...added]).success)return bad();
  for(const [i,file] of added.entries()){
    const result=await store.db.storage.from(store.bucket).upload('files/'+file.id,await uploads[i].file.arrayBuffer(),
      {contentType:'application/octet-stream',upsert:false});
    if(result.error)return fail('첨부파일을 저장하지 못했습니다. 다시 시도해 주세요.',503);
  }
  return [...files,...added];
}

const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'none'; sandbox",'Cross-Origin-Resource-Policy':'same-origin'};
export const fileFailure=(status=404)=>new Response(status===403?'멤버 로그인 후 내려받을 수 있습니다.':'파일을 열 수 없습니다.',{status,headers});

export async function serveAttachment(store:Store,attached:Attachment){
  const bucket=await store.db.storage.getBucket(store.bucket);
  if(bucket.error||bucket.data?.public!==false)return fileFailure(503);
  const blob=await store.db.storage.from(store.bucket).download('files/'+attached.id);
  if(blob.error||!blob.data)return fileFailure();
  return new Response(blob.data,{headers:{...headers,'Content-Type':attached.image||'application/octet-stream',
    'Content-Disposition':attached.image?'inline':"attachment; filename*=UTF-8''"+encodeURIComponent(attached.name).replace(/'/g,'%27')}});
}
