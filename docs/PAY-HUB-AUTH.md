# Pay 계정 로그인과 Hub 테스트 배포

2026-12-12 기준. 기존 Pay(Bubble)가 비밀번호 검증을 담당하고 Supabase가 Hub 알림함과 계정 연결을 저장한다.

## 연결 범위

1. Hub의 로그인 폼이 이메일·비밀번호를 같은 출처의 서버로 전송한다.
2. Hub 서버가 Bubble의 `hub_login`을 호출한다. Bubble의 기본 `Log the user in` 액션만 사용하고 비밀번호를 저장하지 않는다.
3. 받은 사용자 토큰으로 `hub_identity`를 다시 호출한다. 로그인 응답의 사용자 번호와 현재 사용자의 고유 번호가 같아야 한다.
4. 검증한 Pay 고유 번호로 Supabase Auth 내부 계정을 만들거나 재사용하고 `hub_accounts`에 연결한다. 이메일 주소 일치로 기존 계정을 합치지 않는다.
5. 이메일을 발송하지 않는 내부 일회용 토큰 교환으로 Supabase 세션을 발급한다. 토큰은 브라우저 응답 본문에 넣지 않는다. Pay 토큰은 서버 키로 암호화한 HttpOnly 쿠키에 보관한다.
6. 알림 요청마다 Supabase 인증·계정 연결 및 Pay의 현재 로그인 유효성을 확인한다. 로그아웃은 Hub 세션을 종료한다.

이 단계는 **동일 Pay 계정으로 Hub 로그인**하는 연결이다. 이미 열려 있는 Pay 브라우저 세션을 자동으로 넘기는 리다이렉트 SSO와 Pay·모든 외부 서비스의 일괄 로그아웃은 별도 작업이며 구현 완료로 표시하지 않는다.

## Bubble Hotfix 워크플로

코드와 함께 검토하는 선언 사양은 `integrations/bubble/hub-auth.workflows.json`이다. Bubble에서 실제 입력한 내용을 기록한 사양이며 Bubble로 바로 가져오는 앱 내보내기 파일이 아니다.

배포 후보는 **Live에서 생성한 Hotfix `03qzu`**다. Main의 두 초안만 개별 복사하여 추가했다. Main에는 미발행 볼타 작업이 남아 있으므로 Main 전체 배포·자동 Sync/병합을 하지 않는다. BNI Pay BPO-59의 운영 원칙과 2026-12-12 사용자 재확인에 따른다. Live의 기존 백엔드 워크플로 55개에서 Hotfix는 57개가 되었다.

- `hub_login`: 필수 text `email`, `password`; `Log the user in`, Email=email, Password=password, Stay logged in=no. 다른 주문·문자·회원 레코드 수정 액션 없음.
- `hub_identity`: 매개변수 없음. Only when Current User is logged in. Structured JSON으로 `pay_user_id`=Current User unique id, `name`=Current User name 반환. 전체 User 객체·연락처·비밀번호 필드는 반환하지 않음.
- 외부 호출 허용 및 운영 발행 전에는 Hub 연결을 활성화하지 않는다. 테스트/운영 URL을 섞지 않는다.

**현재 실제 상태:** 두 워크플로 모두 `Expose as a public API workflow`가 꺼져 있고 운영에 미발행이다. 로그인 필수 입력·로그인 여부 조건·반환 식은 편집기에서 확인했다. Hotfix 실행 시험에는 개발 DB가 사용되므로 실제 운영 회원 로그인 시험을 대신하지 못한다.

## 배포·설정

테스트 주소: https://bni-hub-test.hq-a48.workers.dev

2026-12-12 이 주소에 배포 및 원격 브라우저 검사를 완료했다. 서버 설정 `HUB_SESSION_KEY`, `HUB_SUPABASE_SECRET_KEY`, `HUB_PAY_API_BASE` 3개는 해당 테스트 Worker의 암호화된 secret으로 등록했다. 키 값은 파일·Git·노트에 보관하지 않았다. `HUB_PAY_AUTH_ENABLED`는 아직 설정하지 않아 로그인 기능은 꺼져 있다.

```sh
node scripts/hub-cloudflare.mjs build
node scripts/hub-cloudflare.mjs preview
node scripts/hub-cloudflare.mjs deploy
```

항상 `wrangler.hub-test.jsonc`를 사용한다. 기존 `wrangler.jsonc`는 Store/Event 운영 설정이다.

서버 설정(키 값은 Git·작업노트·로그에 기록하지 않는다):

- `HUB_PAY_AUTH_ENABLED=1`: 검증 완료 후에만 활성화.
- `HUB_PAY_API_BASE=https://pay.bnikorea.com/version-test/api/1.1/wf` 또는 운영 `/api/1.1/wf`. 두 값만 허용.
- `HUB_SESSION_KEY`: 32바이트 무작위 암호화 키(base64url).
- `HUB_SUPABASE_SECRET_KEY`: 해당 Supabase 프로젝트 서버 전용 키. 기존 Store 전용 JWT를 재사용하지 않는다.
- 기존 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`는 동일 프로젝트.
- `HUB_LOGIN_LIMIT`: Cloudflare rate limiting binding. 누락 시 운영 모드 로그인 거부. 이메일 해시 기준 위치별 약 6회/분이며 전 세계 엄격한 차단이나 Bubble 자체 API 방어를 대체하지 않는다.

테스트 Worker는 결제·주문·조회 API를 차단하고 검색엔진 색인을 제외한다. Pay 수집 스케줄과 결제·문자 발송 경로는 변경하지 않는다.

## 다음 실행 순서

1. Hotfix `03qzu`에서 두 API의 호출 허용 설정을 완료한다. `hub_login`은 인증 전 호출이 가능해야 하고, `hub_identity`는 사용자 토큰이 필요하다. 두 API 모두 privacy rules 무시는 끈다. 인증/공개 설정은 현재 사용자가 직접 확인해야 하는 단계다.
2. 개발 DB의 시험 계정으로 성공·잘못된 비밀번호·토큰 없는 본인 조회를 검증한다. 운영 계정과 개발 계정을 혼동하지 않는다.
3. Hotfix 변경 범위가 두 신규 워크플로뿐인지 확인하고 **운영 발행 승인을 받은 후** Hotfix만 배포한다. Main은 배포하지 않는다.
4. 운영 endpoint의 비인증 거부를 확인한 뒤 테스트 Worker에 `HUB_PAY_AUTH_ENABLED=1`을 설정한다.
5. 사용자가 실제 Pay 계정으로 로그인→본인 알림→로그아웃을 확인한다. 비밀번호를 대화에 요청하거나 기록하지 않는다.
6. 검증 후 별도 승인 범위에서 정식 Hub 도메인을 연결한다.

검증 결과: 관련 단위·스키마 검사 23개 통과, OpenNext 빌드 통과, HTTPS 원격 브라우저의 설치 가능성·모바일·오프라인·재연결·업데이트·개인 캐시 제외·미리보기 차단 통과. 실제 휴대폰 설치와 실제 회원 로그인은 아직 시험하지 않았다.

## 아직 완료하지 않은 항목

- 실제 Pay 사용자 입력으로 로그인→본인 알림→로그아웃 검증.
- 지원서 제출·멤버십 결제·기간·취소/환불/탈퇴·임원 권한의 **현재 상태**를 반환하는 Pay 멤버십 API. `getHubAccess`는 이 연결 전에는 접근을 거부한다. 로그인 성공만으로 자료실 권한을 열지 않는다.
- Pay 원본이 Supabase에 아직 수집되지 않은 새 회원은 `account_sync_pending`으로 안내한다. 즉시 가입 연결은 별도 실시간 전달 작업이 필요하다.
- 자동 알림 생성, 문자와 푸시 동시 발송, 기기별 푸시 구독, 모든 서비스 활동·구매 이력.

## 참고

- [Bubble 기본 사용자 API 인증](https://manual.bubble.io/help-guides/integrations/api/the-bubble-api/authentication/as-a-user)
- [Supabase generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink)
- [Cloudflare rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
