import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';
import * as sharing from '../lib/library/sharing.ts';
import { filterPosts } from '../lib/library/model.ts';
import { PGlite } from '@electric-sql/pglite';

const draft={title:'자료',channel:'experience',draft:true,blocks:[],tags:[],keep:[]};
const origin='https://library.example';
async function sandbox(){
  const rows=[],files=new Map();
  // Supabase SDK와 실제 라우트를 사용하되 모든 요청은 메모리에서 끝낸다.
  const fetch=async(url,options)=>{
    const {pathname,searchParams:q}=new URL(url);
    const method=options.method;
    if(pathname.startsWith('/storage/v1/')){
      const key=pathname.split('/hub-library-test/')[1];
      if(method==='POST'){
        files.set(key,options.body);
        return Response.json({Key:key,Id:'1'});
      }
      return files.has(key)?new Response(files.get(key)):new Response(null,{status:404});
    }
    if(pathname!=='/rest/v1/hub_library_test_posts')throw Error('unexpected path');
    const data=rows.filter(row=>['realm','owner_id','revision','id'].every(k=>!q.has(k)||q.get(k)==='eq.'+row[k]))
      .filter(row=>!q.has('or')||!row.draft||q.get('or')==='(draft.eq.false,owner_id.eq.'+row.owner_id+')');
    if(method==='POST'){
      const row=JSON.parse(options.body);
      rows.push(row);
      return Response.json(row);
    }
    if(method==='PATCH'){
      if(!q.has('owner_id')||!q.has('revision')||!q.has('realm'))throw Error('missing filter');
      if(data.length)Object.assign(data[0],JSON.parse(options.body));
      return Response.json(data[0]??null);
    }
    return Response.json(data);
  };
  const ctx={enabled:true,actor:{realm:'hub-test',id:'member-a',name:'가'},binding:'x'};
  const api={};
  const source=ts.transpileModule(await readFile('app/api/library/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  vm.runInNewContext(source,{exports:api,URL,Response,process:{env:{}},
    require(name){
      if(name==='@/lib/library/server')return {libraryContext:async()=>ctx,testSharingEnabled:()=>ctx.enabled};
      if(name==='@/lib/library/sharing')return sharing;
      if(name==='@supabase/supabase-js')return {createClient:()=>createClient('https://db.example','local',{global:{fetch},auth:{persistSession:false,autoRefreshToken:false}})};
      throw Error(name);
    }});
  const get=(query='')=>api.GET(new Request(origin+'/api/library'+query,{headers:{'x-library-account':'x'}}));
  const save=async(input,file=false,account='x')=>{
    const body=new FormData();
    body.set('payload',JSON.stringify(input));
    if(file)body.append('files',new File(['test'],'연습.txt'));
    const req=new Request(origin+'/api/library',{method:'POST',headers:{origin,'x-library-account':account},body});
    req.headers.set('content-length',String((await req.clone().arrayBuffer()).byteLength));
    return api.POST(req);
  };
  return {get,save,ctx,rows,files};
}

test('실제 자료 API로 두 계정의 임시저장·공유·수정·첨부 교체와 개발 공간 분리',async()=>{
  const {get,save,ctx,rows,files}=await sandbox();
  const first=await save(draft,true);
  assert.equal(first.status,200);
  const {post}=await first.json();
  assert.equal(post.mine,true);
  assert.equal(post.owner_id,undefined);
  assert.equal(files.size,1);
  const file=post.attachments[0].id;
  const url='?post='+post.id+'&file='+file;
  assert.equal(await (await get(url)).text(),'test');
  assert.equal((await (await get()).json()).posts.length,1);
  const other={...ctx.actor,id:'member-b'},self=ctx.actor;
  ctx.actor=other;
  assert.equal((await get(url)).status,404);
  assert.equal((await (await get()).json()).posts.length,0);
  const update={...draft,id:post.id,revision:1,draft:false,keep:[file]};
  assert.equal((await save(update,true)).status,403);
  assert.equal(files.size,1);
  ctx.actor=self;
  assert.equal((await save(update)).status,200);
  assert.equal((await save(update)).status,409);
  assert.equal(rows.length,1);
  const mine=async()=>filterPosts((await (await get()).json()).posts,'mine','',[],'all');
  assert.equal((await mine()).length,1);
  ctx.actor=other;
  assert.equal((await mine()).length,0);
  assert.equal((await (await get()).json()).posts[0].mine,false);
  assert.equal((await get(url)).status,200);
  assert.equal((await save({...update,revision:2})).status,403);
  ctx.actor={...self,realm:'hotfix-43r02'};
  assert.equal((await get(url)).status,404);
  assert.equal((await save({...update,revision:2})).status,403);
  assert.equal((await (await get()).json()).posts.length,0);
  ctx.actor=self;
  assert.equal((await save({...update,revision:2,title:'수정됨',keep:[]},true)).status,200);
  assert.equal((await mine())[0].title,'수정됨');
  assert.equal((await get(url)).status,404);
});
test('작성자·전용 카테고리·이전 계정·다른 자료 첨부·운영 쓰기를 차단한다',async()=>{
  const {get,save,ctx,rows}=await sandbox();
  for(const item of [{owner_id:'someone'},{channel:'leadership'},{channel:'common'},{keep:[crypto.randomUUID()]},{title:' '},{revision:2}]){
    assert.equal((await save({...draft,...item})).status,400);
  }
  assert.equal((await save(draft,false,'old')).status,409);
  ctx.actor=null;
  assert.equal((await get()).status,403);
  ctx.enabled=false;
  assert.equal((await save(draft)).status,404);
  assert.equal(rows.length,0);
});
test('테스트 표의 브라우저 직접 접근과 서버의 작성자 변경을 막는다',async()=>{
  const db=new PGlite();
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
  await db.exec(await readFile('supabase/hub_library_test.sql','utf8'));
  await db.exec("set role service_role;");
  await db.exec("insert into public.hub_library_test_posts(id,realm,owner_id,author_name,channel,title,blocks,tags,attachments) values(gen_random_uuid(),'hub-test','a','test','experience','sample','[]','[]','[]')");
  await db.exec("update public.hub_library_test_posts set title='changed',revision=2 where owner_id='a' and revision=1");
  assert.equal((await db.query('select revision from public.hub_library_test_posts')).rows[0].revision,2);
  await assert.rejects(db.exec("update public.hub_library_test_posts set owner_id='b'"));
  for(const name of ['authenticated','anon']){
   await db.exec('reset role;set role '+name);
   await assert.rejects(db.query('select * from public.hub_library_test_posts'));
   await assert.rejects(db.exec("update public.hub_library_test_posts set title='bad'"));
  }
  await db.close();
});
