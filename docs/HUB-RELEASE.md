# BNI Hub 운영 전환 절차

## 이번 버전의 범위

실제 BNI Pay 계정으로 Hub에 로그인하고, Hub 안에서 같은 계정으로 홈·스토어·이벤트·알림·자료실·계정 설정을 이용한다. 일반 로그인 후 목적지가 없으면 홈으로 이동한다. 자료실에서 로그인을 시작하면 자료실로 돌아온다. **운영 Pay 웹사이트는 별도 로그인이 필요할 수 있다.** Hub의 로그인과 운영 Pay의 브라우저 로그인은 각각 유지된다.

| 구분 | 테스트 | 운영 후보 |
|---|---|---|
| Worker | bni-hub-test | bni-hub-production |
| 공개 주소 | https://bni-hub-test.hq-a48.workers.dev | 연결 전. 승인 후 hub.bnikorea.com |
| 일반 로그인 | 운영 Pay 본인 확인 | 동일 |
| 개발 Pay 시험 | /member?auth=trial | 사용 불가 |
| 자료 표와 비공개 저장소 | hub_library_test_posts · hub-library-test | hub_library_posts · hub-library |
| 정식 멤버 확인 | 명단 전체가 비었을 때만 제출·결제로 시험 | 현역 명단·제출·결제 모두 필요 |
| 임원 | 모의 화면은 실제 권한 없음 | 정식 멤버 중 확인된 유효 임기만 |
| 내 주문 조회 | 실제 Pay 계정만 본인 내역 조회 | 같은 기준으로 조회. 주문 생성과 분리 |
| Hub 결제·실주문 | 닫힘 | 닫힘. 기존 스토어·이벤트 배포는 그대로 유지 |

## 1. 같은 버전으로 다시 검사하기

Git의 승인 대상 커밋 전체 번호를 기록한다. 새 작업 공간에서 해당 커밋을 체크아웃하고 Node.js 24와 잠금 파일대로 설치한다. 저장소의 공개 Supabase 주소와 공개 키가 의도한 프로젝트인지 확인하고 다른 프로젝트의 로컬 환경 설정이 섞이지 않도록 한다.

```sh
git rev-parse HEAD
npm ci
npm run hub:verify
```

이 명령은 코드·SQL 검사, 타입 확인, 회원 화면 정적 생성 차단, OpenNext 공통 빌드, [운영 설정의 Wrangler 모의 배포](https://developers.cloudflare.com/workers/wrangler/commands/workers/), 로컬 Worker 실행을 차례로 수행한다. 실제 Pay, Supabase 요청은 모의 실행기 안에서 응답한다. 운영 게시 기능은 없다. 결과는 로컬 `.wrangler/hub-verification.json`에만 남는다. 커밋 번호와 `trackedClean: true`를 확인하고, 추적되지 않은 입력 파일도 없는 깨끗한 체크아웃을 사용한다. 파일 해시는 이번 실행에서 생긴 파일을 구분한다. 다시 빌드할 때 해시는 바뀔 수 있다.

테스트 반영은 검증 직후 `node scripts/hub-cloudflare.mjs deploy`만 사용한다. 이 명령은 테스트 Worker의 이름, 연결 대상, 허용 설정을 확인한다. 저장소 기본 `wrangler.jsonc`는 기존 스토어·이벤트용이다. 일반 deploy 명령으로 대신하지 않는다.

## 2. 런칭 승인 후 운영 자원 준비

1. Supabase 백업과 기존 [계정·알림](../supabase/hub_notifications.sql), [현역 명단](../supabase/hub_membership.sql) 설치 여부를 확인한다. 설치된 SQL은 반복 실행하지 않는다. 운영용 신규 파일 [임원 임기와 본인 자격](../supabase/hub_executive_terms.sql), [자료 표](../supabase/hub_library_production.sql)를 승인한 프로젝트에 한 번씩 적용한다. 기존 Pay 수집 표는 수정하지 않는다.
2. 공개 접근이 꺼진 `hub-library` 버킷을 만들고 파일당 최대 20MB로 제한한다. 브라우저 직접 접근 정책은 추가하지 않는다. 기존 공유 정책이 새 버킷에 적용되지 않는지 비회원·다른 회원으로 검사한다. 테스트 글과 첨부는 자동 이관하지 않는다.
3. Connect 현역 명단을 Pay 회원 고유 번호와 해당 가입·갱신 주문에 맞춰 확인일·만료일과 함께 등록한다. 탈퇴·만료·취소·환불 사례를 다시 대조한다. Pay 임원 기록을 대조해 원본 임기 번호, 회원 번호, 시작·종료 및 확인 시각을 입력한다. 임기 철회 시 revoked_at에 기록한다. 회원·임기 원본이 반영되기 전에는 자동으로 자격이 생기지 않는다. 종료 시각부터 임원 권한은 사라진다. 동기화 주기와 담당자가 필요하다.
4. [운영 설정](../wrangler.hub-production.jsonc)의 전용 Worker에 테스트와 다른 32바이트 무작위 base64url `HUB_SESSION_KEY` 및 해당 프로젝트의 `HUB_SUPABASE_SECRET_KEY`를 Cloudflare 비밀 설정으로 등록한다. 키는 Git, URL, 노트에 적지 않는다. 공개 경로와 workers.dev가 꺼진 상태로 승인받은 빌드와 이 설정을 사용한다. 기존 도메인 연결과 복구할 Worker 버전을 먼저 기록한다.
5. 공개 전 접근을 제한한 환경에서 실제 계정 두 개와 휴대폰으로 재검증한다. 자신의 글 수정, 다른 회원의 수정 거부, 임시 글 비공개, 첨부 교체, 임기 만료, 탈퇴·환불 후 기존 탭의 접근 거부, 로그아웃 후 재접근 차단, 알림 조회·읽음 처리를 확인한다. 자료 공개 전 파일 검사·보존 정책과 복구 체계도 확인한다. 명단 누락, 공개 저장소, 인증 오류, 다른 회원 자료 노출 중 하나라도 있으면 공개를 중단한다.
6. 승인 범위에 따라 Cloudflare에서 **hub.bnikorea.com** 연결만 전환한다. 기존 Pay·CMS·스토어·이벤트 도메인 설정을 변경하지 않는다. 공개 직후 같은 검사를 반복한다. 문제가 있으면 기존 Worker 버전 또는 종전 도메인 연결로 복귀한다. 새 연결이 최초 배포라면 해당 연결을 닫는다. 저장된 회원 글과 첨부는 유지한다.

## 별도 연동이 필요한 기능

- 운영 Pay까지 로그인 상태를 이어 주려면 [Bubble 외부 앱 인증 설정](https://manual.bubble.io/core-resources/application-settings/api)에 운영용 앱과 `https://hub.bnikorea.com/api/auth/pay/callback`을 승인·등록하고 실제 왕복 시험을 거쳐야 한다. 개발용 43r02의 키는 재사용하지 않는다. 별도로 승인받은 버전에서만 운영 Worker에 전용 HUB_PAY_OAUTH_ID와 HUB_PAY_OAUTH_SECRET을 설정하고 HUB_PAY_OAUTH_MODE를 live로 전환한다. 현재 후보의 검증기는 hub-only 설정만 허용한다. 기존 사용자는 전환 후 Pay에서 처음 한 번 인증한다.
- 이 검증은 실결제, 모든 외부 예약·비회원 이력의 연결, 문자와 모바일 푸시 동시 발송, 임원 자동 수집을 보증하지 않는다. 실주문·결제는 결제사와 주문 저장·접근 권한까지 별도 검증 후 연다. 시험용 공개 키나 개발용 계정으로 운영 거래를 만들지 않는다.
