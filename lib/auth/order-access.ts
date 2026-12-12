import 'server-only';
import { getHubSession } from './hub-session-server';
import { getHubViewer } from './hub-viewer';
import { isSupabaseConfigured } from '../orderStore';

export async function myHubOrders() {
  if (process.env.HUB_DEPLOYMENT_STAGE === 'test' && await getHubViewer()) return {state:'trial'} as const;
  const current = await getHubSession();
  if (!current) return { state: 'signed-out' } as const;
  if (process.env.HUB_DEPLOYMENT_STAGE === 'test') return { state: 'trial' } as const;
  if (process.env.HUB_COMMERCE_ENABLED!=='1'||!isSupabaseConfigured()) return { state:'unavailable' } as const;
  const { supabaseAdmin } = await import('../supabase/admin');
  const { data, error } = await supabaseAdmin.from('orders')
    .select('order_no,domain,status,total_amount,created_at')
    .eq('user_id', current.session.authUserId)
    .order('created_at', {ascending:false});
  if(error || !data)return {state:'unavailable'} as const;
  return {state:'ok',orders:data} as const;
}
