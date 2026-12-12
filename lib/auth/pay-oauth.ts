import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

export const trialOrigin = 'https://bni-hub-test.hq-a48.workers.dev';
export const productionOrigin = 'https://hub.bnikorea.com';
export const productionPay = 'https://pay.bnikorea.com';
export const trialPay = 'https://pay.bnikorea.com/version-43r02';
export const oauthCookie = '__Host-hub-pay-login';
export const expirySeconds = 300;

// 버전과 복귀 주소는 서버가 고정한다. 베타 인증으로 운영 계정을 만들지 않는다.
export function payOAuthConfig(env: NodeJS.ProcessEnv = process.env) {
  const mode = env.HUB_PAY_OAUTH_MODE;
  const clientId = env.HUB_PAY_OAUTH_ID?.trim();
  const secret = env.HUB_PAY_OAUTH_SECRET?.trim();
  if (env.BNI_HUB_APP !== '1' || !clientId || !secret || env.HUB_PAY_AUTH_ENABLED !== '1') return null;
  const production=env.HUB_DEPLOYMENT_STAGE==='production';
  if(!production && env.HUB_DEPLOYMENT_STAGE!=='test')return null;
  if(mode!=='live' && (production||mode!=='43r02'))return null;
  if(mode==='live'&&env.HUB_PAY_API_BASE!==productionPay+'/api/1.1/wf')return null;
  const origin=production?productionOrigin:trialOrigin;
  return { clientId, secret, trial: mode === '43r02', origin,
    pay: mode === '43r02' ? trialPay : productionPay,
    callback: origin + '/api/auth/pay/callback' };
}

// 통합 로그인을 선택하면 설정 누락 시 일반 로그인으로 자동 전환하지 않는다.
export function validHubAuthMode(env: NodeJS.ProcessEnv=process.env){
  const stage=env.HUB_DEPLOYMENT_STAGE, mode=env.HUB_PAY_OAUTH_MODE;
  if(!stage&&env.NODE_ENV!=='production')return !mode;
  if(stage!=='production'&&stage!=='test')return false;
  if(env.HUB_PAY_API_BASE!==productionPay+'/api/1.1/wf')return false;
  if(mode==='hub-only'||(stage==='test'&&mode==='43r02'))return true;
  return mode==='live'&&!!payOAuthConfig(env);
}
export type PayOAuthConfig = NonNullable<ReturnType<typeof payOAuthConfig>>;
const flowSchema = z.object({
  state:z.string().regex(/^[\w-]{43}$/),
  verifier:z.string().regex(/^[\w-]{43}$/),
  trial:z.boolean(), issued:z.number().int(), to:z.string().max(32),
}).strict();

export function startPayAuthorization(config:PayOAuthConfig, to:string, now=Date.now()) {
  const flow = { state: randomBytes(32).toString('base64url'), verifier: randomBytes(32).toString('base64url'),
    issued:now, trial:config.trial, to };
  const url = new URL(config.pay+'/api/1.1/oauth/authorize');
  url.search = new URLSearchParams({
    client_id:config.clientId, redirect_uri:config.callback, response_type:'code', state:flow.state,
    code_challenge_method:'S256',code_challenge:createHash('sha256').update(flow.verifier).digest('base64url'),
  }).toString();
  return {url, cookie:Buffer.from(JSON.stringify(flow)).toString('base64url')};
}

export function verifyPayCallback(config:PayOAuthConfig, cookie:string|undefined, url:URL, now=Date.now()) {
  if (!cookie || cookie.length > 750 || url.origin + url.pathname !== config.callback) return null;
  try {
    const flow=flowSchema.parse(JSON.parse(Buffer.from(cookie,'base64url').toString('utf8')));
    const params=url.searchParams, code=params.get('code');
    if (!code || code.length>2048 || params.has('error') || params.getAll('code').length!==1 ||
        !/^[\x21-\x7e]+$/.test(code) || params.getAll('state').length!==1 ||
        params.get('state')!==flow.state || flow.trial!==config.trial ||
        now<flow.issued || now-flow.issued>=expirySeconds*1000) return null;
    return { code, to:flow.to, verifier:flow.verifier };
  } catch { return null; }
}

const credentials=z.object({
  access_token:z.string().min(16).max(2048),
  expires_in:z.coerce.number().int().positive(),
  uid:z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)
});

export async function exchangePayCode(config:PayOAuthConfig, flow:{code:string;verifier:string}, transport:typeof fetch=fetch) {
  const response=await transport(config.pay+'/api/1.1/oauth/access_token',{
    method:'POST', redirect:'manual', cache:'no-store', signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'},
    body:new URLSearchParams({client_id:config.clientId,client_secret:config.secret,
      code:flow.code,code_verifier:flow.verifier,grant_type:'authorization_code',redirect_uri:config.callback}),
  });
  if(!response.ok||response.redirected)throw new Error('oauth_exchange_failed');
  const text=await response.text();
  if(text.length>16384)throw new Error('oauth_exchange_failed');
  const result=credentials.parse(JSON.parse(text));
  return {token:result.access_token,user_id:result.uid,expires:result.expires_in};
}
