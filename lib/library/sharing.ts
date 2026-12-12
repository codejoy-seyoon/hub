import { z } from 'zod';
import type { Attachment, LibraryPost } from './model';

export type Actor = { realm:'hub-test'|'hotfix-43r02'|'hub-production'; id:string; name:string };
export function libraryTarget(env:NodeJS.ProcessEnv=process.env) {
  if(env.BNI_HUB_APP!=='1')return null;
  if(env.HUB_DEPLOYMENT_STAGE==='test')
    return {table:'hub_library_test_posts',bucket:'hub-library-test',realm:'hub-test',testing:true} as const;
  if(env.HUB_DEPLOYMENT_STAGE==='production'&&env.HUB_LIBRARY_ENABLED==='1')
    return {table:'hub_library_posts',bucket:'hub-library',realm:'hub-production',testing:false} as const;
  return null;
}

export const uuid = z.string().uuid();
const block = z.object({
  id:uuid, type:z.enum(['text','heading','check']), text:z.string().max(30000), checked:z.boolean().optional()
}).strict();
export const submission = z.object({
  id:uuid.optional(), revision:z.number().int().positive().optional(),
  title:z.string().trim().min(1).max(160), channel:z.enum(['templates','experience','questions']),
  blocks:z.array(block).max(80), tags:z.array(z.string().trim().min(1).max(200)).max(8),
  keep:z.array(uuid).max(5), draft:z.boolean()
}).strict().refine(p=>Boolean(p.id)===Boolean(p.revision) &&
  new Set(p.blocks.map(b=>b.id)).size===p.blocks.length &&
  p.blocks.reduce((n,b)=>n+b.text.length,0)<=100000 && new Set(p.keep).size===p.keep.length);
export type Submission = z.infer<typeof submission>;
export type RecordRow = Omit<Submission,'keep'|'id'|'revision'> & {
  id:string; revision:number; attachments:Omit<Attachment,'blob'>[]; updated_at:string;
  realm:Actor['realm']; owner_id:string; author_name:string;
};
export function visiblePost(actor:Actor,row:RecordRow): LibraryPost | null {
  const mine=row.owner_id===actor.id;
  if(row.realm!==actor.realm || (!mine && row.draft))return null;
  return {
    id:row.id, title:row.title, channel:row.channel, author:row.author_name, updatedAt:row.updated_at,
    revision:row.revision, blocks:row.blocks, tags:row.tags, attachments:row.attachments,
    draft:row.draft, pinned:false, example:false, comments:[], mine,
  };
}

export function planSave(actor:Actor, input:Submission, prior:RecordRow|null, files:File[]) {
  if(input.id && (!prior || prior.id!==input.id || prior.realm!==actor.realm || prior.owner_id!==actor.id))
    return {error:'본인이 올린 자료만 수정할 수 있습니다.',status:403} as const;
  if(prior && prior.revision!==input.revision)
    return {error:'다른 화면에서 먼저 수정한 자료입니다. 작성한 내용을 복사한 뒤 새로고침해 주세요.',status:409} as const;
  const kept=prior?.attachments.filter(item=>input.keep.includes(item.id))??[];
  if(kept.length!==input.keep.length || kept.length+files.length>5 ||
    files.some(f=>!f.size || !f.name.trim() || f.name.length>255 || /[\x00-\x1f\/\\]/.test(f.name)) ||
    files.reduce((n,f)=>n+f.size,0)>20*1024*1024)
    return {error:'첨부파일을 확인해 주세요. 빈 파일은 제외하고 최대 5개, 한 번에 20MB까지 올릴 수 있습니다.',status:400} as const;
  const added=files.map(f=>({id:crypto.randomUUID(),name:f.name,size:f.size,type:'application/octet-stream'}));
  const {title,channel,tags,blocks,draft}=input;
  return {
    id:prior?.id??crypto.randomUUID(),added,
    changes:{title,channel,tags,blocks,draft,attachments:[...kept,...added],revision:(prior?.revision??0)+1,updated_at:new Date().toISOString()}
  };
}
