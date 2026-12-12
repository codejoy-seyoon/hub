import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';

const schema=z.object({ payUserId:z.string().min(1).max(128), token:z.string().min(16).max(2048), authUserId:z.string().uuid(), viaPay:z.boolean().optional(), expiresAt:z.number().int().positive() }).strict();
export type PaySession=z.infer<typeof schema>;
export const trialCookie='__Host-bni-pay-hotfix';
const trialSchema=schema.omit({authUserId:true,viaPay:true});
type TrialSession=z.infer<typeof trialSchema>;
const aad=Buffer.from('bni-hub:pay-session:v1');
const trialAad=Buffer.from('bni-hub:pay-hotfix:43r02:v1');
const key=(secret:string)=>{const bytes=Buffer.from(secret,'base64url');if(bytes.length!==32)throw new Error('Session key must be 32 bytes');return bytes;};
export function sealPaySession(session:PaySession, secret:string) {
  return seal(schema.parse(session),secret,aad);
}
export function sealTrialSession(session:TrialSession, secret:string) {
  return seal(trialSchema.parse(session),secret,trialAad);
}
function seal(session:PaySession|TrialSession, secret:string, scope:Buffer) {
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(secret),iv);
  cipher.setAAD(scope);
  const body=Buffer.concat([cipher.update(JSON.stringify(session),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');
}
export function openPaySession(value:string|undefined,secret:string,now=Date.now()):PaySession|null {
  return open(value,secret,now,aad,schema,8*60*60);
}
export function openTrialSession(value:string|undefined,secret:string,now=Date.now()):TrialSession|null {
  return open(value,secret,now,trialAad,trialSchema,30*60);
}
function open<T extends TrialSession>(value:string|undefined,secret:string,now:number,scope:Buffer,validator:z.ZodType<T>,ttl:number):T|null {
  if(!value||value.length>4096)return null;
  try {
    const bytes=Buffer.from(value,'base64url');
    if(bytes.length<29)return null;
    const cipher=createDecipheriv('aes-256-gcm',key(secret),bytes.subarray(0,12));
    cipher.setAAD(scope);cipher.setAuthTag(bytes.subarray(12,28));
    const result=validator.parse(JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8')));
    return result.expiresAt>now && result.expiresAt<=now+ttl*1000 ? result : null;
  } catch { return null; }
}
// A provider-scoped identity, never an email match. Stable UUID v8 prevents races.
export function payAuthIdentity(payUserId:string) {
  const hash=createHash('sha256').update(`bni-pay:hub-auth:v1:${payUserId}`).digest();
  const uuid=Buffer.from(hash.subarray(0,16));uuid[6]=(uuid[6]&15)|128;uuid[8]=(uuid[8]&63)|128;
  const hex=uuid.toString('hex');
  return { id:`${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`, email:`pay-${hash.toString('hex')}@auth.hub.bnikorea.com` };
}
