# BNI ONE 공통 통계 전환

## 현재 운영 방식 — 2026-12-11 17:00 KST

사용자의 ‘기존 페이지에 영향 없이 연결까지 마무리’ 지시에 따라 **기존 경로를 유지하며 전달 작업을 추가**했다. 아래 ‘예약 래퍼 교체’는 과거 후보이며 현재 적용 방식이 아니다.

```text
기존 JOY Connect 집계 → 기존 CMS 저장·발행·공개값 대조 (유지)
                     → last_run.json 검증 완료 결과
                        → BNI_Korea_Statistics_Forward (5분마다·로그온 시)
                        → Cloudflare /v1/korea → 새 대문
기존 공개 CMS 글로벌 통계 → Cloudflare /v1/global (5분 캐시) → 새 대문
```

- `forward_verified_result.py`는 기존 결과 파일만 읽는다. Connect 로그인·CMS 저장·발행·알림 발송을 수행하지 않는다.
- 기존 프로그램 해시, 완료 상태, 운영 모드, 원본 CMS 대조, 교차 확인/재집계 근거, 숫자·평균·날짜를 검사한다. 실제 결과의 완료 시각을 보존하며 과거 숫자에 새 집계 시각을 붙이지 않는다.
- 최신 6시간 안의 검증 결과만 새로 게시한다. 같은 결과는 재게시하지 않는다. 실패하면 이전 값은 유지되고 다음 5분 주기에 재시도한다. 결과 기록은 Git 제외 `runtime/forward-state.json`, `runtime/forward-last-attempt.json`이다.
- 추가 예약작업은 JOY 로그인 사용자 권한, 5분 반복·로그온, 네트워크 실패 시 재시도로 설정했다. 기존 작업 2개의 XML과 집계·래퍼의 SHA256이 변경되지 않았음을 확인했다. 기존 자동화의 메일·문자 경로도 수정하지 않았다.
- `install_forward_task.ps1`은 추가 작업만 설치한다. 이미 같은 이름이 있으면 덮어쓰지 않는다. 계정 비밀번호·API 키를 명령 인수나 예약 XML에 넣지 않는다.
- 최초 연결은 2026-12-11 16:35:33 KST 검증 완료, runId `20261211162337-1`, 99개/3,396명/34.3명/19,268억원이다. 공개 응답과 일치했고 수동 중복 실행 및 실제 예약 실행이 성공했다.
- 글로벌은 Worker가 고정 공개 URL의 챕터·회원 두 값만 읽고 검증해 캐시한다. 원본 조회 실패 시 이전 값과 지연 상태를 돌려준다. `checkedAt`은 공개 페이지 확인 시각으로, 글로벌 원천 집계 시각과 구분한다.
- 기본 미리보기에서도 실제 두 통계 API를 사용한다. 공개 통계 읽기만 localhost:3021에 허용했으며 브라우저 쓰기는 계속 거부한다.
- 서버 배포 버전 `2747368a-e5bf-4e95-8422-e8c4ed629f97`. Python 기본 User-Agent의 Cloudflare 1010 응답은 식별 가능한 `BNIKoreaStats/1.0`으로 해결했다. Worker는 호환되는 `redirect:manual`로 응답 코드를 검사해 다른 목적지로 따라가지 않는다.
- 새 CMS 디자인 발행, HUB 전체 배포, Git 원격 전송은 별도다. 현재 사용자 요청의 실제 통계 연결은 로컬 새 대문과 Cloudflare에서 완료했다.

검사: Node 19개, Python 10개. 브라우저에서 실제 수치·기준시각과 ‘미리보기 자료’ 표시 제거를 확인했다. 기존 예약의 미래 집계 전체 과정을 새로 실행한 것은 아니며, 기존 완료 결과와 추가 전달 작업의 실제 예약 실행을 검증했다.

원복은 새 전달 작업만 중지하면 된다. 기존 CMS 집계 작업은 그대로 계속 작동한다. 결과 파일·원본 코드·기존 작업은 삭제하지 않는다.

## 이전 준비 기록

2026-12-11 12:47 KST: R2 활성화, 비공개 버킷과 전용 Worker 배포, `stats.bnikorea.com` HTTPS 연결 완료. 실제 통계 첫 게시·예약작업 전환·CMS 새 대문 발행은 아직 하지 않았다.

## 운영 서버 확인 결과

- 버킷 `bni-statistics`: Standard / APAC 위치 힌트. r2.dev 공개 접근 비활성, 버킷 직접 사용자 도메인 없음.
- Worker `bni-statistics`: `stats.bnikorea.com` 사용자 도메인, 게시용 WRITE_TOKEN 설정 완료. 키는 Git 제외 runtime 설정과 Worker secret에만 저장했고 로컬 설정 파일은 현재 Windows 사용자만 접근하도록 ACL을 제한했다.
- 배포 버전: `81378152-3bc2-43de-94c9-1115be5609a8` (비밀키 등록 후).
- HTTPS 검사 8개 통과: 빈 통계 `503 NO_SNAPSHOT`, 미인증 쓰기 401, 인증된 잘못된 자료 422, CMS Origin 허용, 비허용 Origin 차단, 이미지 3개 200 및 원본 SHA256 일치.
- 저장소에 시험값이나 과거 수치를 넣지 않았다. 현재 API의 503은 아직 실제 집계가 없음을 뜻한다.
- 검사 결과: `runtime/deployment-verification-20261211.json` (인증키 없음).

## 쉬운 설명

기존 방식은 숫자가 바뀔 때마다 CMS 안내 책자를 다시 인쇄했다. 새 방식은 검증된 숫자 묶음을 Cloudflare 전광판에 넣고, CMS 대문과 HUB가 같은 전광판을 읽는다. Connect를 세는 사람 역할은 1단계에서 JOY PC가 계속 맡는다. PC 전원·Connect 로그인 문제까지 해결한 서버 이전은 아니다.

```text
JOY의 기존 Connect 집계 함수
  → 기존 교차 확인 / 재집계 / 급변 검사
  → publish_stats.py (CMS 편집·발행 없음)
  → 통계 전용 Worker → 비공개 R2
  → 공개 집계 JSON → 새 CMS 대문 / HUB
```

## 구성과 데이터

- 전용 Worker: `workers/bni-statistics/wrangler.jsonc`, 이름 `bni-statistics`.
- **저장소 루트의 wrangler.jsonc는 운영 Store/Event용이다. 이 작업에 사용하지 않는다.**
- 사용자 도메인: `stats.bnikorea.com`. 전용 Worker Custom Domain으로 연결했다. 기존 와일드카드·루트·Pay·Store·Event 설정은 이 배포에 포함하지 않았다.
- R2 버킷 `bni-statistics`: 비공개. `r2.dev` 공개·R2 사용자 도메인은 켜지 않는다. Worker만 읽고 쓴다.
- `GET /v1/korea`: 챕터 수, 유효 멤버 수, 평균 챕터 크기, 누적 TYFCB(억원), 집계 시각·기간·검증 상태만 공개.
- `PUT /v1/korea`: 게시용 비밀키 필요. 브라우저 Origin 요청은 거부한다. 인증키는 프런트·CMS·Git·볼트에 넣지 않는다.
- 정수·범위·평균·날짜·추가 필드 검사. 운영에서는 미리보기 자료를 거부한다. 새 집계 6시간 이내만 게시, 최신 묶음은 조건부 쓰기로 교체한다. 중복 실행은 같은 결과일 때만 성공. 이전 시각 결과는 거부한다.
- R2 `public/korea.json`은 논리적 키 이름이며 공개 버킷이라는 뜻이 아니다. `history/<runId>.json`은 집계 이력만 남긴다. 회원 원본·연락처·비밀번호를 전송하지 않는다.
- 국내 기준: 기존 Connect 집계 그대로. TYFCB는 2018-01부터 해당 월까지 누적. Pay 결제 합계와 다르다.
- 글로벌은 기존 CMS `.bni-global-stats__item` 원본을 읽는다. 새 글로벌 API를 만든 것이 아니다. 원본 위젯·갱신 로직을 보존한다.
- `/entry-assets/`에는 사용 중인 이미지 3개만 Static Assets로 묶는다. 생성 이력 JSON·미사용 이미지·인증키를 포함하지 않는다. 원본은 삭제하지 않는다.

## 화면 동작

- 대문: 사진 위 큰 국내 통계, 위쪽 작은 글로벌 보조 줄, 기존 숫자 증가 효과 유지.
- 국내 숫자는 Cloudflare 우선. 전환 전에는 기존 CMS 변수로 표시하고 집계 시각 미확인 문구를 보여준다.
- 성공한 값을 받은 뒤 통신 장애가 나면 그 값을 유지하며 최신 확인 지연 표시. 처음부터 원본을 못 읽으면 0으로 꾸미지 않는다.
- 집계 후 36시간을 넘기면 갱신 확인 중 표시. 매일 집계이며 실시간 수집이라고 표시하지 않는다.
- 5분 재조회 및 화면 복귀 조회. 요청 간격 최소 15초.
- HUB 서버 환경 `BNI_STATISTICS_URL=https://stats.bnikorea.com/v1/korea`. 공개 인증키 없이 서버가 검증해서 `/api/one/statistics`로 공급한다.
- 로컬 `.env.local`에는 localhost 공급 주소만 추가했다. 기존 파일은 runtime에 복사 보존했다. 운영 환경 파일은 변경하지 않았다.

## 초기 제한과 해결 이력

Wrangler 로그인 정상. R2 목록 조회는 `Please enable R2 through the Cloudflare Dashboard. [code: 10042]`를 반환했다. 브라우저 R2 시작 화면에도 **내 계정에 R2 구독 추가**가 있다. 화면에는 기본 $0 + 추가 사용량, 무료 범위 초과 과금, 자동 갱신·약관 동의가 명시되어 있었다. 구독 버튼은 누르지 않았다. 활성화에 대한 사용자 확인이 필요하다.

위 문단은 초기 사전 확인 기록이다. 이후 BNO-68에서 활성화·통계 전용 서버 배포를 승인받았고, 2026-12-11 사용자가 다른 카드 등록 후 구매 완료를 알렸다. CLI 버킷 조회와 브라우저 목록으로 활성화를 확인했으므로 이 제한은 해결됐다. 구매 직후 브라우저에 잠깐 남았던 권한 오류도 새로고침 후 해소됐다.

## 로컬 재현

```powershell
node scripts/build-cms-entry.mjs
node node_modules/wrangler/bin/wrangler.js dev --config workers/bni-statistics/wrangler.jsonc --env local --local --port 8789
```

별도 터미널에서 다음을 실행한다. `.dev.vars.local`에는 로컬용 임의 키 `WRITE_TOKEN`이 먼저 있어야 한다. 운영키와 구분한다.

```powershell
node scripts/statistics-local-check.mjs
node --test scripts/statistics-worker.test.mjs scripts/statistics-clients.test.mjs scripts/cms-stats.test.cjs
python ops/connect-statistics/test_publish_stats.py
python ops/connect-statistics/prepare_cutover.py
node node_modules/typescript/bin/tsc --noEmit
node scripts/run-one.mjs build
```

`statistics-local-check.mjs`는 주소가 localhost로 고정되어 있다. 로컬 R2에 `preview:true` 시험 숫자만 넣는다. Connect에 로그인하거나 실집계를 실행하지 않는다.

## 승인 후 전환 순서

1. R2 구독 활성화·통계 전용 서버 배포는 BNO-68에서 승인받았고 완료했다. 같은 승인을 다시 요청하지 않는다. 예약작업 전환·CMS 발행은 구체적인 대상과 결과를 준비한 뒤 승인 범위를 확인한다. 사용자 AGENTS의 운영 배포/외부 전송 확인 규칙을 따른다.
2. R2 활성화 후 버킷 생성, 전용 Worker 배포, 운영용 WRITE_TOKEN 비밀 등록, `stats.bnikorea.com` 사용자 도메인 연결. 새 도메인 인증서·이미지 3개·빈 통계 503 상태를 확인한다. 운영키는 `runtime/settings.json`의 `writeToken`과 Worker secret에만 안전하게 저장한다. 파일 ACL도 JOY 실행 계정으로 제한한다. 설정 파일의 `endpoint`는 해당 HTTPS 주소다.
3. 기존 Connect 집계기를 사용해 첫 집계·대조를 수행한다. 초기 전환에만 `--bootstrap`으로 현재 공개 CMS 수치를 비교 기준으로 허용한다. 빈 저장소 이외의 서버 장애는 CMS로 우회하지 않고 실패·재시도한다. 실행 예: `publish_stats.py --apply --headless --bootstrap --json-out <private-result.json>`.
4. 이번 실행 runId·네 수치·기간·시각이 공개 JSON과 일치하는지 확인한다. 신규 수치를 기존 값처럼 고정 입력하지 않는다. 집계기 본체 해시가 달라지면 자동 중단하고 최신본을 검토한다.
5. `prepare_cutover.py`가 만든 `runtime/daily_korea_stats.cloudflare.py`와 실제 래퍼의 차이를 다시 검토한다. 두 예약작업이 실행 중이 아닌 시간에 원본 래퍼를 날짜 붙은 백업으로 **복사**하고 후보를 원래 실행 경로에 적용한다. 예약 시간 17:00·20:00/로그온 따라잡기·3회 재시도·실패 알림은 유지한다. 새 성공 기준은 `feed_verified`와 `verification_target=cloudflare`. `live_verified`는 거짓이며 CMS 발행 성공을 가장하지 않는다.
6. 기존 Google 감시: `runtime/appscript_webhook.cloudflare.gs`는 로컬 원본 기반 후보일 뿐이다. 운영 Apps Script 최신 코드와 차이를 확인한 뒤 반영한다. 기존 트리거 설치 여부를 먼저 확인한다(볼트에는 설치 대기 기록). 이미 설치됐다면 통계 JSON과 오늘 날짜를 대조하도록 갱신한다. 설치되지 않았다면 독립 감시 설치·알림 시험은 별도 확정한다. 보고 메일·문자·시트 대상은 기존 설정을 보존한다.
7. CMS 현재 페이지와 위젯 원문을 백업한다. `design/cms-entry/cms-content.html`을 **새 전용 위젯**에 넣는다. 기존 자동화가 쓰던 위젯1721110에는 넣지 않는다. 기존 글로벌 원본은 삭제하지 않는다. 기존 한국 통계 블록은 전환 검증 동안 보존한다. 실제 화면 표시·외부 조회·숫자 증가·모바일·HUB 버튼을 확인한다. 최종 CMS 도메인의 CSP/CORS는 운영 단계에서 검증한다. 공개 응답 헤더에 CSP가 없다는 사실만으로 모든 CMS 제한이 없다고 단정하지 않는다.
8. 새 HUB는 별도 배포 대상으로 연결한다. 현재 루트 Cloudflare 설정은 bni-store이므로 이를 덮어써 HUB를 배포하지 않는다. BNI ONE 기능들은 아직 개발 중이며, CMS의 HUB 버튼 목적지가 준비되었는지 확인 후 대문을 발행한다.
9. 기존 미발행 수정이 함께 나가지 않도록 CMS 발행 대상을 검토하고 승인된 변경만 발행한다. Cloudflare JSON과 대문/HUB 실제 표시의 일치, 다음 예약 실행의 성공, 독립 감시 상태를 확인한 뒤 전환 완료로 기록한다.

단계 3의 자동화 코드는 기존 정기 수집기를 전환하기 위한 코드다. 에이전트가 브라우저 도구 제한을 우회해 직접 실행하는 수단으로 사용하지 않는다. 실집계 승인 실행은 허용된 운영 실행 경로로 진행하고 결과 파일로 검증한다.

## 되돌리기

CMS 전용 위젯과 기존 위젯의 원문 백업을 복구한다. 신규 래퍼 실행이 없는지 확인한 뒤 원래 래퍼의 백업을 복사해 되돌린다. 두 게시 경로를 동시에 실행하지 않는다. 감시를 바꿨으면 원래 대상 또는 복구된 대상에 맞춘다. 신규 R2 이력·이미지·소스는 삭제하지 않는다. 공유 피드가 문제가 있으면 대문은 보존된 CMS 원본을 읽도록 data-statistics-url을 비워 되돌릴 수 있다. HUB는 마지막 성공값/연결 지연 표시를 유지한다.

## 검증 근거

- Node 16개 + Python 6개 검사 통과: 인증, 검증, 동시 게시, 중복, 역순, 마지막 정상값, 글로벌 원본, 감시 파서, CMS 미접속, 기존 재집계 유지.
- 실제 로컬 Worker/R2 게시·공개 조회·재전송·미인증 차단 통과.
- Next 타입 검사와 운영 빌드 통과. Worker `deploy --dry-run` 통과(업로드 없음).
- 앱 브라우저에서 대문·HUB 동일 시험값 확인, 대문 390px에서 숫자/시각·가로 넘침 확인.
- 실 Connect 집계·실 Cloudflare 저장·CMS 발행·GAS 배포·알림 발송·다음 예약 성공은 **아직 검증 전**이다.

공식 문서: [R2 Workers API](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/), [로컬 R2](https://developers.cloudflare.com/r2/local-development/), [Worker Static Assets](https://developers.cloudflare.com/workers/static-assets/binding/).
