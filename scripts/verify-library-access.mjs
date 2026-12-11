import assert from 'node:assert/strict';

// Run against a local production build, not next dev. No real identities used.
const origin = process.env.LIBRARY_CHECK_ORIGIN || 'http://127.0.0.1:3012';
const target = new URL(origin);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname), '로컬 검사 주소만 사용합니다.');
for (const path of ['/library', '/library?member=true&executive=true&preview=true']) {
  const response = await fetch(new URL(path, origin), { headers: { Cookie: 'hub_member=true; hub_role=executive' } });
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.ok(html.includes('BNI Pay로 이동'));
  assert.ok(html.includes('현재 Pay 로그인 연결을 준비하고 있습니다.'));
  assert.ok(!html.includes('원투원 미팅 준비 체크리스트'));
  assert.ok(!html.includes('자료실 디자인 미리보기'));
  console.log(`확인: ${path} → 회원 안내, 자료 미공개`);
}
const preview = await fetch(new URL('/library/preview', origin));
assert.equal(preview.status, 404);
assert.ok(!(await preview.text()).includes('원투원 미팅 준비 체크리스트'));
console.log('확인: 운영 빌드의 /library/preview → 404');
