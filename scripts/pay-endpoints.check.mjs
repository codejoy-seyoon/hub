// Explicit negative checks only. Never takes a real member's credentials.
import assert from 'node:assert/strict';

const base = process.argv[2];
if (!base || !/^https:\/\/pay\.bnikorea\.com\/(?:version-[a-z0-9]+\/)?api\/1\.1\/wf$/.test(base)) {
  throw new Error('검사할 Pay API 기본 주소를 명시하세요.');
}
const checks = [
  { label: '필수 입력 누락 거부', endpoint: 'hub_login', body: {}, statuses: [400] },
  { label: '잘못된 로그인 거부', endpoint: 'hub_login', body: { email: 'hub-auth-probe@example.invalid', password: 'invalid-test-only-20261212' }, statuses: [400, 401] },
  { label: '토큰 없는 본인 조회 거부', endpoint: 'hub_identity', body: {}, statuses: [401, 403] },
  { label: '무효 토큰 본인 조회 거부', endpoint: 'hub_identity', body: {}, token: 'invalid-test-only-20261212', statuses: [401, 403] },
];
for (const check of checks) {
  const response = await fetch(`${base}/${check.endpoint}`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json', ...(check.token ? { Authorization: `Bearer ${check.token}` } : {}) },
    body: JSON.stringify(check.body),
  });
  assert.ok(response.headers.get('content-type')?.includes('application/json'), `${check.label}: JSON 응답이 아닙니다.`);
  assert.ok(check.statuses.includes(response.status), `${check.label}: 예상하지 못한 HTTP ${response.status}`);
  const data = await response.json();
  assert.notEqual(data.status, 'success', `${check.label}: 요청이 성공으로 처리됐습니다.`);
  assert.equal(data.response?.token, undefined);
  assert.equal(data.response?.pay_user_id, undefined);
  console.log(`${check.label}: HTTP ${response.status} 통과`);
}
console.log('검사 범위: 입력 오류·비인증 거부만. 실제 회원 로그인 성공 검증은 별도입니다.');
