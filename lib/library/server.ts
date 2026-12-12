import 'server-only';
import { createHmac } from 'node:crypto';
import { cookies } from 'next/headers';
import { trialCookie } from '@/lib/auth/pay-session';
import { getLibraryAccess } from '@/lib/auth/hub-access';
import { getHubViewer } from '@/lib/auth/hub-viewer';
import type { Actor } from './sharing';

export function testSharingEnabled() {
  return process.env.BNI_HUB_APP==='1' && process.env.HUB_DEPLOYMENT_STAGE==='test';
}

// 개발 Pay 세션은 격리된 모의 자료만 사용한다. 운영 회원 권한으로 변환하지 않는다.
export async function libraryContext() {
  const viewer=testSharingEnabled()&&(await cookies()).has(trialCookie)?await getHubViewer():null;
  const trial=viewer?.trial===true;
  const access=trial?null:await getLibraryAccess();
  const actor:Actor|null=trial?{realm:'hotfix-43r02',id:viewer.payUserId,name:viewer.profile.name}:
    testSharingEnabled()&&access?.allowed?{realm:'hub-test',id:access.payUserId,name:access.profile?.name??'멤버'}:null;
  // 다른 탭에서 계정이 바뀐 뒤 이전 작성 창을 저장하지 않도록 화면과 계정을 묶는다.
  const binding=actor?createHmac('sha256',process.env.HUB_SESSION_KEY!)
    .update(JSON.stringify(['library',actor.realm,actor.id])).digest('hex'):undefined;
  return {access,actor,trial,binding};
}
