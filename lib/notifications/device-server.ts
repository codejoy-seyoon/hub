import 'server-only';
import {cookies} from 'next/headers';
import {createClient} from '@supabase/supabase-js';
import {deliveryConfig,digest} from './delivery';

export const deviceCookie='bni-hub-device';
export async function detachDevice(keepUser?:string){
  const jar=await cookies();
  const token=jar.get(deviceCookie)?.value;
  if(!token)return;
  const cfg=deliveryConfig(process.env);
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.HUB_SUPABASE_SECRET_KEY;
  if(!url||!key||(!cfg.live&&!cfg.test))return;
  const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  let query=client.from('hub_push_devices'+cfg.suffix).delete().eq('browser_hash',digest(token));
  if(keepUser)query=query.neq('pay_user_id',keepUser);
  const {error}=await query;
  if(error)throw new Error('device_remove_failed');
  if(!keepUser)jar.delete(deviceCookie);
}
