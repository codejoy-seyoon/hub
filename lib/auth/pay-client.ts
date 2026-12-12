import { z } from 'zod';

const id = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);
export const payIdentitySchema = z.object({
  pay_user_id: id,
  name: z.string().trim().min(1).max(80),
  photo_url: z.string().url().startsWith('https://').nullable().optional().catch(null),
});
export const payLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(1024),
}).strict();
const tokenSchema = z.object({ token: z.string().min(16).max(2048), user_id: id, expires: z.number().positive() });
export class PayAuthError extends Error {
  constructor(public code: string, public status = 503) { super(code); }
}

/** Bubble remains the password authority. No password is persisted or mirrored. */
export class PayClient {
  private base: string;
  constructor(base: string, private transport: typeof fetch = fetch) {
    if (!['https://pay.bnikorea.com/api/1.1/wf', 'https://pay.bnikorea.com/version-test/api/1.1/wf', 'https://pay.bnikorea.com/version-43r02/api/1.1/wf'].includes(base)) {
      throw new PayAuthError('connection_unavailable');
    }
    this.base = base;
  }
  private async call(endpoint: string, body: object, token?: string) {
    let response: Response;
    try {
      // Workers의 fetch는 독립 함수로 호출하고 인증 요청의 리다이렉트는 따르지 않는다.
      const { transport } = this;
      response = await transport(`${this.base}/${endpoint}`, {
        method: 'POST', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
    } catch { throw new PayAuthError('connection_unavailable'); }
    if (response.redirected || (response.status >= 300 && response.status < 400)) throw new PayAuthError('connection_unavailable');
    if ([400,401,403].includes(response.status)) throw new PayAuthError('invalid_credentials',401);
    if (response.status===429) throw new PayAuthError('too_many_attempts',429);
    if (!response.ok) throw new PayAuthError('connection_unavailable');
    const text=await response.text();
    if (text.length>16384) throw new PayAuthError('invalid_response');
    try {
      const json=JSON.parse(text);
      if (json.status !== 'success') throw new Error();
      return json.response;
    } catch { throw new PayAuthError('invalid_response'); }
  }
  async identity(token: string) {
    const result=payIdentitySchema.safeParse(await this.call('hub_identity',{},token));
    if (!result.success) throw new PayAuthError('invalid_response');
    return result.data;
  }
  async login(input: z.infer<typeof payLoginSchema>) {
    const credentials=payLoginSchema.parse(input);
    const result=tokenSchema.safeParse(await this.call('hub_login',credentials));
    if (!result.success) throw new PayAuthError('invalid_response');
    return this.verifyCredentials(result.data);
  }
  async verifyCredentials(result: z.infer<typeof tokenSchema>) {
    const identity=await this.identity(result.token);
    if (identity.pay_user_id !== result.user_id) throw new PayAuthError('identity_mismatch',401);
    return { ...result, identity };
  }
}
