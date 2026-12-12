import 'server-only';
import {createHmac} from 'node:crypto';
import {getHubSession} from '@/lib/auth/hub-session-server';
import {getHubAccess,getLibraryAccess} from '@/lib/auth/hub-access';
import {calendarStaff,scheduleStore} from './server';
import {present,type NewsRow,type Viewer} from './news';

export async function newsContext(){
  const store=scheduleStore();
  const account=await getHubSession();
  if(!store||!account)return {store,viewer:null,key:'',binding:null};
  const [staff,membership]=await Promise.all([calendarStaff(store),getHubAccess()]);
  const admin=staff.status===200;
  // 명단 도입 전 테스트 자료실에만 쓰는 신청·결제 증빙으로는 비밀글을 열 수 없다.
  const member=membership.allowed;
  if(!admin&&!member&&!(process.env.HUB_DEPLOYMENT_STAGE==='test'&&membership.reason==='integration_unavailable'&&(await getLibraryAccess()).allowed))
    return {store,viewer:null,key:'',binding:null};
  const viewer:Viewer={id:account.session.payUserId,name:account.profile.name?.trim().slice(0,100)||'멤버',staff:admin,member,master:staff.status===200&&staff.master};
  const sign=(purpose:string)=>createHmac('sha256',process.env.HUB_SESSION_KEY!)
    .update(JSON.stringify([purpose,store.news,viewer.id,account.session.authUserId])).digest('hex');
  return {store,viewer,key:sign('like'),binding:sign('post')};
}
export async function newsList(){
  const {store,viewer,key,binding}=await newsContext();
  const result={binding,member:!!viewer?.member,author:viewer?.name,master:!!viewer?.master,admin:!!viewer?.staff};
  const posts=[];
  if(!store)return {...result,posts:[],error:true};
  for(let page=0;;page++){
    const query=store.db.from(store.news).select('*').not('content','is',null)
      .order('pinned',{ascending:false}).order('created_at',{ascending:false}).order('id').range(page*50,page*50+49);
    if(!viewer)query.eq('secret',false).in('category',['공지','이벤트']);
    const {data,error}=await query;
    if(error||!data)return {...result,posts:[],error:true};
    for(const row of data){
      const post=present(row as NewsRow,viewer,key);
      if(post)posts.push(post);
    }
    if(data.length<50)break;
  }
  return {...result,posts,error:false};
}
