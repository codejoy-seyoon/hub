import {buildPushPayload,type VapidKeys} from '@block65/webcrypto-web-push';
import {createHmac,randomBytes} from 'node:crypto';
import {z} from 'zod';

// 구독 내용을 서버의 임의 URL 요청으로 이용할 수 없도록 발송사와 경로를 한정한다.
export function validPushEndpoint(raw:string){
  try {
    const u=new URL(raw);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!u.pathname.slice(1))return false;
    if(u.hostname==='fcm.googleapis.com')return /^\/(fcm\/send|wp)\/.+/.test(u.pathname);
    return u.hostname==='updates.push.services.mozilla.com'||u.hostname==='web.push.apple.com'||
      u.hostname==='push.apple.com'||u.hostname.endsWith('.push.apple.com')||
      u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.notify.windows.com.cn');
  }catch{return false;}
}
export const device=z.object({
  endpoint:z.string().max(2048).refine(validPushEndpoint),
  expirationTime:z.number().int().positive().nullable().default(null),
  keys:z.object({auth:z.string().regex(/^[\w-]{22}$/),p256dh:z.string().regex(/^B[\w-]{86}$/)}).strict(),
}).strict();
export type Device=z.infer<typeof device>;
export type Outcome='accepted'|'expired'|'retry'|'rejected'|'review'|'disabled';
type Fetch=typeof fetch;
export async function webPush(target:Device,vapid:VapidKeys,id:string,title:string,body:string,send:Fetch=fetch):Promise<Outcome>{
  if(!vapid.subject||!vapid.publicKey||!vapid.privateKey)return 'disabled';
  if(!device.safeParse(target).success)return 'rejected';
  if(target.expirationTime&&target.expirationTime<=Date.now())return 'expired';
  try{
    const packet=await buildPushPayload({
      data:{id,title,body:Array.from(body).slice(0,500).join('')},
      options:{ttl:3600,topic:id.replace(/-/g,'').slice(0,32)},
    },target,vapid);
    // Workers는 redirect: error를 요청 생성 시 거부한다. manual로 3xx를 따르지 않고 실패 처리한다.
    const response=await send(target.endpoint,{...packet,redirect:'manual',signal:AbortSignal.timeout(8000)});
    if(response.ok)return 'accepted';
    if(response.status===410||response.status===404)return 'expired';
    return response.status>=500||response.status===429?'retry':'rejected';
  }catch{return 'retry';}
}

export function mobileNumber(raw:string){
  const digits=raw.replace(/[ ()-]/g,'').replace(/^\+?8210/,'010');
  return /^010\d{8}$/.test(digits)?digits:null;
}
type SmsConfig={key?:string;secret?:string;from?:string};
export async function solapi(to:string,text:string,config:SmsConfig,send:Fetch=fetch):Promise<Outcome>{
  if(!config.key||!config.secret||!config.from)return 'disabled';
  const phone=mobileNumber(to);
  if(!phone||!/^0\d{7,10}$/.test(config.from)||!text.trim()||Buffer.byteLength(text)>1900)return 'rejected';
  const date=new Date().toISOString(),salt=randomBytes(16).toString('hex');
  const signature=createHmac('sha256',config.secret).update(date+salt).digest('hex');
  try{
    const r=await send('https://api.solapi.com/messages/v4/send-many/detail',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json',Authorization:'HMAC-SHA256 apiKey='+config.key+', date='+date+', salt='+salt+', signature='+signature},
      body:JSON.stringify({messages:[{from:config.from,to:phone,text}]}),
    });
    if(r.status===429)return 'retry';
    if(r.status>=500)return 'review';
    if(!r.ok)return 'rejected';
    const result=await r.json();
    if(result.failedMessageList?.length||result.groupInfo?.count?.registeredFailed)return 'rejected';
    return result.groupInfo?.groupId?'accepted':'review';
  }catch{
    // 응답 유실 시 실제 문자 접수 여부를 알 수 없어 자동 재발송하지 않는다.
    return 'review';
  }
}
