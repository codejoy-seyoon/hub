# Pay 계정 로그인과 Hub 테스트 배포

운영 후보의 기준은 [운영 전환 절차](HUB-RELEASE.md)다. 일반 Hub 로그인 후 운영 Pay는 별도 로그인이다. 운영용 신규 SQL과 도메인 전환은 적용 전이다.

2026-12-12 기준. 기존 Pay(Bubble)가 비밀번호 검증을 담당하고 Supabase가 Hub 알림함과 계정 연결을 저장한다.

**2026-12-12** · [테스트 Hub의 Pay 로그인](https://bni-hub-test.hq-a48.workers.dev/member)에서 실제 계정과 알림함을 확인했다. 이 로그인은 기존 Pay Live의 `hub_login`과 `hub_identity`를 사용한다. Pay 웹사이트에 로그인 쿠키를 발급하는 경로는 아래와 같이 따로 시험한다.

## 통합 로그인 시험과 서비스 이동

- 새 Hotfix `43r02`에만 `BNI Hub Test 43r02`를 등록했다. 로그인 페이지는 `login`이고 복귀 주소는 `https://bni-hub-test.hq-a48.workers.dev/api/auth/pay/callback`이다. Main은 수정하거나 동기화하지 않는다. 별도 배포 승인 전에는 이 Hotfix를 운영에 보내지 않는다.
- 테스트 Worker `bni-hub-test`에서만 `HUB_PAY_OAUTH_MODE=43r02`를 쓴다. `HUB_PAY_OAUTH_ID`와 `HUB_PAY_OAUTH_SECRET`은 Worker 암호화 설정에만 둔다. [시험 화면](https://bni-hub-test.hq-a48.workers.dev/member?auth=trial)에서 개발용 계정으로 인증한다. 실제 Pay 회원 로그인과 혼동하지 않는다.
- 시작 요청의 출처와 돌아올 주소를 제한한다. 5분 안에 브라우저와 일치하는 state를 확인한 뒤 서버에서 코드 교환과 Pay 고유 번호 대조를 한다. PKCE 요청을 보내며 제공자의 실제 처리와 state 반환은 성공 시험으로 확인해야 한다. 실패하면 검사를 약화하지 않는다.
- 인증 성공 시 최대 30분간 별도 암호화 쿠키로 시험한다. Hub로 돌아와 ‘대표님 · 개발용’을 확인하고 평소와 같은 메뉴의 BNI Pay를 눌러 `/version-43r02/`로 다시 들어간다. 개발 Pay 선인증 후 같은 브라우저에서 Hub 복귀와 재진입을 확인했다. 기존 Hub 로그인과 섞이지 않도록 다른 브라우저에서 시작한다. 개발 계정은 운영 Supabase 세션을 만들거나 실제 회원의 주문·알림·자료를 읽을 수 없다.
- 기존 Hub 비밀번호 로그인은 Pay 브라우저에 로그인 쿠키를 발급하지 않는다. 현재 운영 Pay는 이 시험용 연결 요청을 `invalid_client`로 거부한다. 시험 후 사용자의 결정과 별도 승인 전까지 Live에 반영하지 않는다. 정식 전환 후에도 기존 방식으로 로그인한 회원은 처음에 Pay에서 다시 인증해야 한다.
- 테스트 Hub에서 로그인한 회원의 스토어·이벤트 링크는 같은 주소의 `/store`·`/event`로 이어진다. 일반 로그인 후 내 주문은 서버가 본인의 Pay 계정 및 Hub 계정 번호를 검증해 연결된 내역만 표시한다. 개발용 로그인에서는 실제 주문을 읽지 않는다. 테스트 Hub의 주문 생성, 결제, 비회원 조회 API는 차단한다. 외부 서비스의 로그인과 통합 로그아웃은 별도 연동이 필요하다.

## 정식 멤버 자격

Supabase에 `supabase/hub_membership.sql`을 적용했다. 두 개의 신규 항목만 사용자 승인을 받았고 명단은 비어 있다. 수기로 확인한 Connect 회원 번호와 Pay 회원 고유 번호, 해당 가입·갱신 주문 번호, 확인 시각, 유효 기한을 연결한다. 동명이인과 중복·누락은 확인 전까지 보류한다. 탈퇴 시 회수 시각을 반영한다. 명단 반영 전의 탈퇴는 감지할 수 없다.

로그인한 사용자는 명단을 직접 조회할 수 없다. `hub_current_membership()`은 본인의 연결 상태, 수기 현역 정보, 제출한 지원서, 연결된 주문과 결제·환불을 대조한다. 자격이 없거나 확인이 불가능하면 자료실은 잠긴다. 임원은 실제 임기를 확인하는 연결이 끝날 때까지 일반 멤버 권한만 받는다.

**테스트 자료실 예외** · 현역 명단 전체가 비어 있고 본인 확인 함수가 기록을 찾지 못했을 때만 마지막 가입·갱신 성공 주문과 제출된 서류를 대조한다. 취소·환불·삭제·불일치는 거절하며 명단이 한 건이라도 있으면 예외가 끝난다. 이 방법으로 아직 반영되지 않은 탈퇴·만료를 판별할 수 없으므로 연습 자료에만 사용한다. 임원·담당자 확인은 해당 전용 분류를 선택할 때 안내한다. [시험과 전환 절차](HUB-LIBRARY.md)를 참고한다.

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

**Live에서 생성한 Hotfix `03qzu`를 배포했다.** Main의 두 초안만 개별 복사하여 추가했다. Main에는 미발행 볼타 작업이 남아 있으므로 Main 전체 배포·자동 Sync/병합을 하지 않는다. BNI Pay BPO-59의 운영 원칙과 2026-12-12 사용자 재확인에 따른다. Live의 기존 백엔드 워크플로 55개에서 배포 후 57개가 되었다. Hotfix는 Bubble 배포 절차에 따라 자동 정리되고 편집기는 Live로 이동했다.

- `hub_login`: 필수 text `email`, `password`; `Log the user in`, Email=email, Password=password, Stay logged in=no. 다른 주문·문자·회원 레코드 수정 액션 없음.
- `hub_identity`: 매개변수 없음. Only when Current User is logged in. Structured JSON으로 `pay_user_id`=Current User unique id, `name`=Current User name 반환. 전체 User 객체·연락처·비밀번호 필드는 반환하지 않음.
- 외부 호출 허용 및 운영 발행 전에는 Hub 연결을 활성화하지 않는다. 테스트/운영 URL을 섞지 않는다.

**실제 설정:** 사용자가 두 워크플로의 `Expose as a public API workflow`를 켰다. `hub_login`은 `None required`, `hub_identity`는 `User & admin`이며 두 곳 모두 privacy rules 무시는 꺼져 있다. 편집기와 Hotfix API 호출로 확인한 뒤 승인된 범위로 Live에 반영했다. Hotfix 실행 시험에는 개발 DB가 사용되므로 운영 발행 뒤 운영 주소에서도 별도로 거부 검사를 수행했다.

2026-12-12 17:13 KST Hotfix `/version-03qzu/api/1.1/wf` 호출 결과: 필수 입력 없는 로그인 400, 존재할 수 없는 시험 이메일의 잘못된 로그인 400, 토큰 없는 본인 조회 401, 잘못된 토큰의 본인 조회 401. 성공 로그인은 아직 시험하지 않았다. 기존 Hub의 Pay 클라이언트는 운영 URL을 향하도록 준비했으며 이 Hotfix URL을 자동으로 사용하지 않는다.

운영 배포 뒤 검사 명령: `node scripts/pay-endpoints.check.mjs https://pay.bnikorea.com/api/1.1/wf`. 필수 입력 누락 400, 잘못된 로그인 400, 토큰 없음 401, 무효 토큰 401로 **4개 통과**했다. 실제 회원 자격 증명을 받지 않는 오류·비인증 검사이며 성공 로그인을 증명하지 않는다. 배포 후 정리된 `/version-03qzu/` 주소를 다음 실행에 재사용하지 않는다.

### 배포 검사에서 추가된 최소 수정

백엔드 검사가 꺼져 있어 이를 켜자 기존 `set status text`(workflow `bTRjT1`, event `bTRjV1`)가 오류 1건으로 나타나 배포가 차단됐다. `statusText`가 required인데 7개 Return data 모두 Only when 조건이 있었다. Live에서도 같은 필수 선언과 7개 조건부 액션을 직접 확인했다. Live 읽기 전용 화면은 0 issues였으므로 양쪽 검사 표시가 같다고 기록하지 않는다.

Hotfix에서 `statusText` 반환값 선언만 **optional**로 변경했다. 기존 7개 반환 조건·문구·액션, 입력 `formLinkpay`는 수정하지 않았다. 조건에 맞지 않는 상황에 임의의 결제 상태를 추가하지 않는다. 백엔드 검사를 켠 상태에서 **0 issues / No issues found**를 재확인했고 배포 검토 대화상자가 정상 열렸다. 이 수정 1건을 명시한 최종 승인을 받아 신규 API 2개와 함께 Live에 반영했다. 결제·문자 실제 실행 시험은 하지 않았다.

근거: [Bubble Custom events의 Return data 오류 해결 설명](https://manual.bubble.io/help-guides/logic/workflows/events/frontend-events/custom-events). Git 사양의 `existingWorkflowFixes`에 변경 전후를 기록했다.

## 배포·설정

테스트 주소: https://bni-hub-test.hq-a48.workers.dev

2026-12-12 22:02 KST에 `bni-hub-test`에서만 `HUB_PAY_AUTH_ENABLED=1`을 설정했다. 기존 암호화 키·Supabase 서버 키·Pay 주소는 유지했다. 실제 Pay와 Supabase에 연결되므로 첫 로그인에 성공하면 Auth 계정과 `hub_accounts` 연결이 생길 수 있다.

활성화 직후 시험 로그인에서 503이 발생했다. 로컬 Workers 실행 환경에서 객체에 저장한 `fetch`의 호출 방식과 `redirect: 'error'`가 각각 예외를 일으키는 것을 재현했다. 독립 함수로 호출하고 `manual`로 3xx 응답을 거부한다. 로그인과 본인 확인 모두 다른 주소로 정보를 전달하지 않는다.

22:07 KST에 수정본 `c4f1803e-96a8-416c-ac83-957e47a03d2f`가 테스트 트래픽 100%에 적용됐다. 단위·스키마 검사 24개와 OpenNext 빌드가 통과했다. Workers 모의 응답으로 정상 로그인·본인 확인, 잘못된 계정, 리다이렉트 차단을 확인했다. 배포 주소에서 로그인 폼 200, 빈 입력 400, 시험 계정 401 `invalid_credentials` 및 쿠키 미발급, 비로그인 알림 401, 테스트 주문 차단 403을 확인했다.

```sh
node scripts/hub-cloudflare.mjs build
node scripts/hub-cloudflare.mjs preview
node scripts/hub-cloudflare.mjs deploy
```

항상 `wrangler.hub-test.jsonc`를 사용한다. 기존 `wrangler.jsonc`는 Store/Event 운영 설정이다.

서버 설정(키 값은 Git·작업노트·로그에 기록하지 않는다):

- `HUB_PAY_AUTH_ENABLED=1`은 테스트 Worker에만 적용했다.
- 실제 Hub 세션에는 `HUB_PAY_API_BASE=https://pay.bnikorea.com/api/1.1/wf`만 허용한다. 개발 시험은 별도 경로다.
- `HUB_SESSION_KEY`: 32바이트 무작위 암호화 키(base64url).
- `HUB_SUPABASE_SECRET_KEY`: 해당 Supabase 프로젝트 서버 전용 키. 기존 Store 전용 JWT를 재사용하지 않는다.
- 기존 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`는 동일 프로젝트.
- `HUB_LOGIN_LIMIT`: Cloudflare rate limiting binding. 누락 시 운영 모드 로그인 거부. 이메일 해시 기준 위치별 약 6회/분이며 전 세계 엄격한 차단이나 Bubble 자체 API 방어를 대체하지 않는다.

테스트 Worker는 결제·주문·조회 API를 차단하고 검색엔진 색인을 제외한다. Pay 수집 스케줄과 결제·문자 발송 경로는 변경하지 않는다.

## 초기 배포 기록과 후속 확인

1. 완료: Hotfix `03qzu`에서 사용자가 API 공개·인증 설정 적용, 편집기 확인 완료.
2. 완료: 필수 입력·잘못된 자격 증명·비인증/무효 토큰 거부 검사. 당시에는 유효한 개발 계정으로 시험하지 않았다. 이후 43r02 개발 계정의 왕복을 따로 확인했다.
3. 완료: 백엔드 검사 0건, 신규 API 2개·기존 optional 선언 수정 1건을 사용자 승인 후 Hotfix만 Live 배포. Main 배포·Sync 없음.
4. 운영 API 거부 검사 4개, 테스트 Worker 로그인 활성화, 호환 수정 및 원격 거부 검사를 마쳤다.
5. 일반 로그인 후 홈으로 이동한다. 알림 등에서 먼저 로그인을 요청하면 원래 화면으로 돌아온다. 본인 이름·알림함·새로고침 후 세션 유지·로그아웃 후 접근 차단을 확인한다. 비밀번호를 대화에 요청하거나 기록하지 않는다.
6. 검증 후 별도 승인 범위에서 정식 Hub 도메인을 연결한다.

검증 결과: 관련 단위·스키마 검사 23개 통과, OpenNext 빌드 통과, HTTPS 원격 브라우저의 설치 가능성·모바일·오프라인·재연결·업데이트·개인 캐시 제외·미리보기 차단 통과. 이후 테스트 Hub에서 실제 Pay 계정 로그인과 프로필 표시를 확인했다. 실제 휴대폰 설치 확인은 남았다.

## 아직 완료하지 않은 항목

- 실제 알림 읽음 처리와 로그아웃, 운영용 통합 로그인 승인 및 운영 Pay까지 동일 계정으로 재진입 확인. 개발 Pay에서 성공한 결과와 구분한다.
- 수기 현역 명단 반영과 임원 임기 연결, 만료·탈퇴·환불 시 회수 확인. 적격 회원의 테스트 자료실 입장은 확인했다.
- Pay 원본이 Supabase에 아직 수집되지 않은 새 회원은 `account_sync_pending`으로 안내한다. 즉시 가입 연결은 별도 실시간 전달 작업이 필요하다.
- 자동 알림 생성, 문자와 푸시 동시 발송, 기기별 푸시 구독, 모든 서비스 활동·구매 이력.

## 참고

- [Bubble의 외부 앱 인증 설정](https://manual.bubble.io/core-resources/application-settings/api)

- [Bubble 기본 사용자 API 인증](https://manual.bubble.io/help-guides/integrations/api/the-bubble-api/authentication/as-a-user)
- [Supabase generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink)
- [Cloudflare rate limiting binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
