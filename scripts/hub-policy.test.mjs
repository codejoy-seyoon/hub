import test from 'node:test';
import assert from 'node:assert/strict';
import { decideHubAccess, authorizeHubRequest } from '../lib/auth/hub-policy.ts';

const base = () => ({ payUserId: 'pay-test-user', accountStatus: 'active', applicationStatus: 'submitted', membershipPaymentStatus: 'paid', membershipStatus: 'active', executiveMember: false, revision: 1 });
const access = (change = {}, permission = 'hub.member') => decideHubAccess('pay-test-user', { ...base(), ...change }, permission);

test('가입만으로는 접근할 수 없고 지원서·결제·정식 멤버 상태가 모두 필요하다', () => {
  assert.equal(access().allowed, true);
  assert.equal(access({ applicationStatus: 'not_submitted' }).reason, 'application_required');
  assert.equal(access({ membershipPaymentStatus: 'unpaid' }).reason, 'payment_required');
  assert.equal(access({ membershipStatus: 'pending' }).reason, 'membership_pending');
  assert.equal(access({ membershipStatus: 'pending', executiveMember: true }, 'hub.executive').allowed, false);
});

test('임원 지정은 임원 정보만 추가하고 해제 후 일반 멤버 권한은 유지한다', () => {
  assert.deepEqual(access({ executiveMember: true }).permissions, ['hub.member', 'hub.executive']);
  assert.equal(access({}, 'hub.executive').reason, 'permission_required');
  assert.deepEqual(access().permissions, ['hub.member']);
  assert.equal(access({}, 'admin').allowed, false);
});

test('멤버 프로필은 자격을 확인한 뒤에만 제공하고 사진 오류는 자격을 바꾸지 않는다', () => {
  const profile = { name: '테스트 멤버', photoUrl: 'https://example.com/avatar.png' };
  assert.deepEqual(access({ profile }).profile, profile);
  const revoked = access({ profile, membershipStatus: 'withdrawn' });
  assert.equal(revoked.allowed, false);
  assert.equal('profile' in revoked, false);
  const invalidPhoto = access({ profile: { name: '테스트 멤버', photoUrl: 'javascript:alert(1)' } });
  assert.equal(invalidPhoto.allowed, true);
  assert.deepEqual(invalidPhoto.profile, { name: '테스트 멤버', photoUrl: null });
});

test('멤버십 취소·환불·탈퇴는 임원에게도 최우선으로 모든 권한을 회수한다', () => {
  for (const membershipStatus of ['cancelled', 'refunded', 'withdrawn', 'expired']) {
    const result = access({ membershipStatus, executiveMember: true });
    assert.equal(result.reason, 'membership_revoked'); assert.deepEqual(result.permissions, []);
  }
  for (const membershipPaymentStatus of ['cancelled', 'partially_refunded', 'refunded']) {
    assert.equal(access({ membershipPaymentStatus, executiveMember: true }).reason, 'membership_revoked');
  }
  assert.equal(access({ accountStatus: 'disabled' }).reason, 'account_inactive');
  assert.equal(access({ accountStatus: 'deleted' }).reason, 'account_inactive');
});

test('다른 사람·누락·알 수 없는 회원 정보로 접근할 수 없다', () => {
  assert.equal(access({ payUserId: 'other' }).reason, 'identity_mismatch');
  for (const value of [null, {}, { ...base(), membershipStatus: 'unknown' }, { ...base(), executiveMember: 'true' }, { ...base(), revision: -1 }]) {
    assert.equal(decideHubAccess('pay-test-user', value).reason, 'invalid_record');
  }
  assert.equal(decideHubAccess('', base()).reason, 'login_required');
});

test('연동 미설정·조회 실패·세션 만료 시 접근하지 못한다', async () => {
  const now = Date.parse('2026-12-10T10:00:00Z');
  const provider = { verifySession: async () => ({ payUserId: 'pay-test-user', expiresAt: '2026-12-10T11:00:00Z' }), readCurrentMember: async () => base() };
  assert.equal((await authorizeHubRequest(null)).reason, 'integration_unavailable');
  assert.equal((await authorizeHubRequest({ ...provider, verifySession: async () => null }, 'hub.member', now)).reason, 'login_required');
  assert.equal((await authorizeHubRequest({ ...provider, readCurrentMember: async () => { throw Error('offline'); } }, 'hub.member', now)).reason, 'verification_unavailable');
  assert.equal((await authorizeHubRequest(provider, 'hub.member', now + 3600000)).reason, 'session_expired');
  assert.equal((await authorizeHubRequest(provider, 'hub.member', now)).allowed, true);
});

test('로그인 중에도 다음 요청에서 최신 임원 해제·탈퇴를 반영한다', async () => {
  let member = { ...base(), executiveMember: true };
  let reads = 0;
  const now = Date.parse('2026-12-10T10:00:00Z');
  const provider = { verifySession: async () => ({ payUserId: 'pay-test-user', expiresAt: '2026-12-10T11:00:00Z' }), readCurrentMember: async () => { reads++; return member; } };
  assert.equal((await authorizeHubRequest(provider, 'hub.executive', now)).allowed, true);
  member = { ...member, executiveMember: false, revision: 2 };
  assert.equal((await authorizeHubRequest(provider, 'hub.executive', now)).allowed, false);
  assert.equal((await authorizeHubRequest(provider, 'hub.member', now)).allowed, true);
  member = { ...member, membershipStatus: 'withdrawn', revision: 3 };
  assert.equal((await authorizeHubRequest(provider, 'hub.member', now)).allowed, false);
  assert.equal(reads, 4);
});
