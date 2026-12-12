import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';

export const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export const equal=(a:string,b:string)=>timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)));
export function deliveryConfig(env:NodeJS.ProcessEnv){
  const live=env.BNI_HUB_APP==='1'&&env.HUB_DEPLOYMENT_STAGE==='production';
  const test=env.BNI_HUB_APP==='1'&&env.HUB_DEPLOYMENT_STAGE==='test';
  const suffix=test?'_test':'';
  const vapid={subject:env.HUB_PUSH_SUBJECT||'',publicKey:env.HUB_PUSH_PUBLIC_KEY||'',privateKey:env.HUB_PUSH_PRIVATE_KEY||''};
  const sms={from:env.HUB_SMS_FROM,key:env.HUB_SMS_KEY,secret:env.HUB_SMS_SECRET};
  const ready=(live||test)&&/^B[\w-]{86}$/.test(vapid.publicKey)&&/^[\w-]{43}$/.test(vapid.privateKey)&&/^(mailto:\S+@\S+|https:\/\/\S+)$/.test(vapid.subject);
  const enabled=live&&env.HUB_DELIVERY_ENABLED==='1'&&(env.HUB_DISPATCH_TOKEN?.length??0)>=32;
  return {test,live,suffix,vapid,sms,ready,enabled,push:enabled&&ready,
    text:enabled&&env.HUB_SMS_ENABLED==='1'&&!!(sms.from&&sms.key&&sms.secret)};
}
export const campaignSchema=z.object({
  group:z.enum(['all','person','training','chapter']),
  filter:z.string().trim().max(150),
  title:z.string().trim().min(1).max(80),
  body:z.string().trim().min(1).max(500),
  path:z.enum(['/notifications','/orders','/training','/library','/store','/']),
  id:z.string().uuid(),confirmation:z.string().max(200).optional(),
}).strict().refine(v=>v.group==='all'?!v.filter:!!v.filter);
export function approval(key:string,actor:string,id:string,hash:string,expires=Date.now()+300000){
  return hash+'.'+expires+'.'+createHmac('sha256',key).update(JSON.stringify([actor,id,hash,expires])).digest('hex');
}
export function verifyApproval(key:string,actor:string,id:string,token:string){
  const [hash,until]=token.split('.');
  const expiry=Number(until);
  if(!/^[a-f0-9]{64}$/.test(hash)||!Number.isSafeInteger(expiry)||expiry<=Date.now()||!equal(token,approval(key,actor,id,hash,expiry)))return null;
  return hash;
}
export function nextState(result:string,attempt:number){
  return result==='retry'&&attempt>=4?'review':result==='disabled'?'review':result;
}
