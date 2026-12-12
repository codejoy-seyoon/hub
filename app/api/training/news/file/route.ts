import {z} from 'zod';
import {newsContext} from '@/lib/training/news-server';
import {readable,type NewsRow} from '@/lib/training/news';
import {fileFailure,serveAttachment} from '@/lib/training/uploads';

export async function GET(request:Request){
  const query=new URL(request.url).searchParams;
  const post=z.string().uuid().safeParse(query.get('post'));
  const file=z.string().uuid().safeParse(query.get('file'));
  if(!post.success||!file.success)return fileFailure();
  try{
    const {store,viewer}=await newsContext();
    if(!store)return fileFailure(503);
    const {data,error}=await store.db.from(store.news).select('*').eq('id',post.data).not('content','is',null).maybeSingle();
    const row=data as NewsRow|null;
    if(error||!row||!readable(row,viewer))return fileFailure();
    const attached=row.content.attachments?.find(f=>f.id===file.data);
    if(!attached)return fileFailure();
    if(!attached.image&&!viewer)return fileFailure(403);
    return await serveAttachment(store,attached);
  }catch{return fileFailure(503);}
}
