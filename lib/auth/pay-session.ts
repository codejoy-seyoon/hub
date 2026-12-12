import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';

const schema=z.object({ payUserId:z.string().min(1).max(128), token:z.string().min(16).max(2048), authUserId:z.string().uuid(), expiresAt:z.number().int().positive() }).strict();
export type PaySession=z.infer<typeof schema>;
const aad=Buffer.from('bni-hub:pay-session:v1');
const key=(secret:string)=>{const bytes=Buffer.from(secret,'base64url');if(bytes.length!==32)throw new Error('Session key must be 32 bytes');return bytes;};
export function sealPaySession(session:PaySession, secret:string) {
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(secret),iv);
  cipher.setAAD(aad);
  const body=Buffer.concat([cipher.update(JSON.stringify(schema.parse(session)),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');
}
export function openPaySession(value:string|undefined,secret:string,now=Date.now()):PaySession|null {
  if(!value||value.length>4096)return null;
  try {
    const bytes=Buffer.from(value,'base64url');
    if(bytes.length<29)return null;
    const cipher=createDecipheriv('aes-256-gcm',key(secret),bytes.subarray(0,12));
    cipher.setAAD(aad);cipher.setAuthTag(bytes.subarray(12,28));
    const result=schema.parse(JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8')));
    return result.expiresAt>now && result.expiresAt<=now+8*60*60*1000 ? result : null;
  } catch { return null; }
}
// A provider-scoped identity, never an email match. Stable UUID v8 prevents races.
export function payAuthIdentity(payUserId:string) {
  const hash=createHash('sha256').update(`bni-pay:hub-auth:v1:${payUserId}`).digest();
  const uuid=Buffer.from(hash.subarray(0,16));uuid[6]=(uuid[6]&15)|128;uuid[8]=(uuid[8]&63)|128;
  const hex=uuid.toString('hex');
  return { id:`${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`, email:`pay-${hash.toString('hex')}@auth.hub.bnikorea.com` };
}
