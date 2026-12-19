# BNI Hub 제작 인계

## 현재 기준 — 2026-12-12

**BNI Pay → Hub(PWA) → 모든 하위 서비스**가 최종 구조다. Pay의 고유 회원 ID로 가입부터 이용·구매·문의·자료 다운로드/업로드·환불·탈퇴까지 연결한다. 알림 화면·조회/읽음 API를 구현하고 사용자 승인 후 기존 Supabase에 알림함과 계정 연결 표를 실제 적용했다. 실제 Pay 세션 교환·알림 생산·문자/푸시 발송·운영 Hub 배포는 아직 완료하지 않았다. 상세 인계는 `supabase/HUB-NOTIFICATIONS.md`.

### 반드시 이어서 구현할 공통 기반

- **실제 BNI Pay ↔ Hub 인증·프로필 연동**: CMS 게시 문제가 아니다. Git에 있는 UI·판정 규칙을 실제 Pay 세션·최신 멤버 자격·이름·사진에 연결하는 구현이 남아 있다.
- **공통 알림**: BNI Pay의 기존 문자 발송 사건에서 SMS와 수신을 허용한 고객의 푸시를 함께 발송. 하위 서비스도 같은 알림 시스템과 Hub 알림함을 사용한다. Pay 구매 고객의 안내 수신과 정식 멤버의 전용 자료 접근 권한을 구분한다.
- **통합 이용 이력·마이페이지**: 트레이닝, 스토어 굿즈, 대관, 스테이, 이벤트 티켓의 모든 주문·예약·결제·이용·취소·환불을 한 고객의 시간순 내역으로 모은다. 고객 본인과 권한 있는 운영자는 같은 원본 데이터를 기준으로 본다. 주문/결제 상태와 실제 이용 상태를 구분한다.
- 이동 클릭만으로 구매·다운로드 완료로 기록하지 않는다. 각 서비스 서버가 고유 이벤트 ID와 Pay 회원 ID로 실제 완료 결과를 보내야 한다. 중복·지연 이벤트, 구독/로그아웃, 권한 회수도 처리한다.
- 전체 요구 정본: 볼트 BNO-102. 아직 통합 DB·실제 Pay 어댑터·SMS+푸시 연동·실거래 마이페이지를 구현 완료한 것은 아니다.

### PWA 구현·실행

- `node scripts/run-one.mjs dev --hostname 127.0.0.1 --port 3011`: Hub 실행기에 `BNI_HUB_APP=1`, `NEXT_PUBLIC_STORE_BASE=/store`를 설정한다.
- `/install`: 앱 아이콘과 큰 설치 버튼. 지원 브라우저는 `navigator.install()`을 우선 호출하고 이전 브라우저는 `beforeinstallprompt`를 사용한다. Windows 미지원 창은 실제 Edge 열기 버튼, Android는 Chrome 열기 버튼을 제공한다. iPhone/Safari의 홈 화면 추가는 웹에서 자동 실행할 수 없어 실제 아이콘 두 단계로 안내한다. 설치 취소·요청 수락·설치 완료를 구분하며 외부 브라우저 열기를 설치 성공으로 표시하지 않는다.
- `/guide`: Pay 가입·멤버십을 출발점으로 12개 서비스 안내. 현재 외부 서비스는 새 창 연결이며 완전한 단일 도메인·SSO를 의미하지 않는다. 내부 하위 화면에는 공통 Hub/이용 안내 링크를 제공한다.
- `/manifest.webmanifest`, `/sw.js`: Hub 모드·허용 호스트에서만 제공. 현재 허용은 `hub.bnikorea.com`, `localhost`, `127.0.0.1`, `[::1]`. 별도 HTTPS 미리보기 호스트 사용 시 허용 목록을 명시적으로 갱신해야 한다.
- 서비스워커는 공통 오프라인 안내와 아이콘 5개만 캐시한다. 회원·자료·HTML·RSC·API·결제 응답은 캐시에 저장하지 않는다. 인터넷이 끊겼을 때 기존 개인 정보를 재생하는 기능은 없다.
- 업데이트는 사용자가 작성 중인 내용을 저장한 뒤 적용하도록 안내. 배포 시 `lib/pwa/config.ts`의 `HUB_PWA_VERSION`을 올린다. 첫 설치는 새 버전 알림으로 표시하지 않는다.
- 설치 기반과 서비스 데이터 통합은 별개다. 별도 도메인 서비스에도 공통 회원·활동 이벤트·알림을 연결하는 후속 작업이 필요하다. 하위 서비스를 PWA 제품 범위에서 제외한다는 뜻이 아니다.
- 아이콘 원본은 기존 `public/brand/bni-logo-white.png`, 재생성은 `node scripts/build-hub-icons.mjs`.
- 기존 `wrangler.jsonc`는 Store/Event 운영용이다. 이번 PWA 작업에서 운영 배포·도메인 전환은 하지 않았다. HTTPS Hub 전용 배포 설정과 실기기 확인이 남아 있다.

- 코드 정본: `C:\DEV\bni-hub`, 브랜치 `codex/bni-one-index`. 기존 `wrangler.jsonc`의 Store/Event를 배포하지 않는다.
- Hub 미리보기: `http://127.0.0.1:3011/`. CMS 대문 미리보기: `http://127.0.0.1:3021/cms-frontdoor-preview.html`.
- CMS 원본은 `design/cms-entry/`이며 `node scripts/build-cms-entry.mjs`로 삽입본과 미리보기를 만든다. 공개 목적지와 로컬 미리보기 목적지를 구분한다. CMS는 아직 새 디자인으로 발행하지 않았다.
- 기존 17:00 JOY 집계와 CMS 발행은 보존했다. 별도 5분 전달 작업이 검증된 결과만 `stats.bnikorea.com`에 전달한다. 글로벌 값은 기존 공개 CMS에서 읽는다. Connect 집계가 클라우드로 옮겨진 것은 아니다.
- 대문 통계는 사진 위 별도 영역, 각 사진틀 중앙축 정렬, 숫자 증가 효과를 유지한다. Hub의 중복 통계와 하단 갱신 섹션은 제거했다.
- Hub 서비스 카드: 이벤트·스토어 / 자료실·게시판·매거진·챌린지 / 트레이닝(두 칸)·스페이스·Stay. 균일한 3×3 배열은 채택하지 않았다.
- 상단은 멤버 로그인과 햄버거 버튼. 메뉴 순서는 BNI Pay → 스토어 → 챕터 방문 신청 → 온보딩 → 트레이닝 → 자료실 → 게시판 → 이벤트 → 스페이스 → 스테이 → 챌린지 → 매거진.
- 햄버거 메뉴의 고정 맨 위는 알림(`/notifications`, 실제 읽지 않은 개수), 맨 아래는 계정 설정(`/account/settings`)과 로그인 멤버의 로그아웃이다. 가운데 서비스/PWA 안내만 스크롤한다. 알림센터는 전체/읽지 않음·서비스 분류·상세·읽음·모두 읽음·페이지 나누기를 제공한다. Supabase 세션이 없으면 로그인 안내, Pay 연결이 없으면 계정 연결 안내를 표시한다. `/notifications/preview`는 개발 전용 예시이며 운영 빌드 404다. 계정 설정과 실제 Pay 로그아웃은 후속 구현이다. 실제 `onLogout` 연결 전에는 로그아웃 성공을 표시하거나 Store 등의 쿠키를 임의 삭제하지 않는다.
- `/member`: 회원가입·로그인 안내 → 실제 BNI Pay `/signup`, `/login`. 이 페이지가 SSO 구현은 아니다.
- 서버에서 유효한 멤버로 확인되면 공용 헤더는 ‘멤버 로그인’ 대신 사진과 ‘이름 대표님’을 표시한다. `HubHeader.tsx`가 공통 권한 판정을 사용하며 실제 Pay 어댑터는 아직 없다. `/member/preview`는 개발 전용 표시 확인 화면이고 실제 로그인 상태를 만들지 않는다. 사진 미등록·로드 실패 시 기본 아이콘을 사용한다.
- 온보딩은 메뉴·멤버 여정·첫 활동 준비하기 모두 `https://welcome-bnikorea.com`.
- `/spaces`: 서울숲 공용 인트로 → ‘어디에서 함께할까요?’ → FIELD(서울숲포휴 208 호) 또는 C Lounge(서울숲 포휴 1013호). FIELD는 `http://127.0.0.1:8767/FIELD-preview.html#/space`, C Lounge는 `https://seoul.coachingtown.com`. Stay는 `https://kissamoon.coachingtown.com`.
- `/library/preview`: 개발 전용 시안. 운영 빌드에서는 404. `/library`: 서버 멤버 판정 진입점. 실제 Pay 인증 어댑터와 자료 저장 서버는 미연결이며 예시 데이터로 멤버 인증을 대신하지 않는다.
- 방문 신청은 아직 선택 챕터 안내 후 기존 CMS 신청 폼으로 연결한다. Hub 자체 접수·초대장·이메일·문자·푸시, Connect 수기 가져오기와 한국 멤버 검색은 구현 대기다.
- 서비스명 BNI Hub는 대문에 반영했으나 Hub 일부 제목·푸터·내부 식별자에는 BNI ONE이 남아 있다. 전체 명칭 정돈 완료로 해석하지 않는다.

### 남은 순서

1. Hub 전용 HTTPS 배포를 준비하고 확인받은 뒤 발행한다. 기존 Store/Event 운영 설정을 그대로 배포하지 않는다.
2. Android·iPhone 실기기의 설치·재실행·업데이트·오프라인 안내를 검증한다. 현재 확인은 데스크톱 Chrome 실제 엔진과 모바일 크기다.
3. 실제 Pay 세션·회원 ID·프로필·정식 멤버/임원·취소환불/탈퇴 상태를 연결한다. `pay_user` 명부와 `auth.users` 로그인은 다르며 이메일만으로 자동 연결하지 않는다.
4. 기존 문자 발송 사건에서 Supabase `hub_record_notification`을 호출하도록 연결하고 공통 푸시 발송을 구현한다. 알림 저장 표가 있다고 자동 발송되지는 않는다. 전 서비스 이용 이력·고객 마이페이지도 실제 데이터 연결이 남아 있다.

### 재검증

```powershell
node node_modules/typescript/bin/tsc --noEmit --incremental false
node --test scripts/hub-policy.test.mjs scripts/library-model.test.mjs scripts/statistics-clients.test.mjs
node scripts/verify-one-catalog.mjs
node --test scripts/hub-pwa.test.mjs
node --test scripts/notifications.test.mjs
# 개발 서버 3011 실행 중
node scripts/notifications.browser.mjs
node scripts/run-one.mjs build
# 별도 터미널: node scripts/run-one.mjs start --hostname 127.0.0.1 --port 3012
node scripts/hub-pwa.browser.mjs
```

전체 기록은 볼트 `C:\SEYOON\03. Projects\bni_hub\00 인덱스 — BNO 리뉴얼 제작 기록.md`와 BNO-99의 이슈별 최신 상태, BNO-100의 Git 전송 결과부터 읽는다. 인증 설정·실행 기록·R2 매뉴얼 화면 캡처는 Git에 넣지 않는다. 디자인 보관본은 당시 상태이며 최신 앱을 덮어쓰는 자료로 사용하지 않는다.

## 이전 단계 인계 기록 — 당시 상태 보존

아래의 ‘준비 중’, 링크, 미구현 상태는 기록 당시 설명이다. 위 현재 기준과 후속 볼트 기록을 우선한다.

**통합 권한 기준 — 2026-12-10 19:08 KST:** BNO-25부터 읽는다. Pay의 지원서·멤버십 결제·정식 자격으로 공통 멤버 권한을 판단하고 임원 지정/해제·취소/환불/탈퇴를 반영한다. `lib/auth/hub-policy.ts`와 검사 6개 추가. 실제 Pay 인증·세션 교환·최신 자격 API는 미연결이며 `hub-access.ts`는 접근을 허용하지 않는다. `/library`는 회원 안내, 기존 예시 UI는 개발 전용 `/library/preview`로 이동(운영 빌드 404). 현재는 정식 멤버도 실제 Pay 로그인으로 입장하지 못한다.

**자료실 추가 — 2026-12-10 18:58 KST:** 사용자 선택으로 HUB 내부 /library 구현. 본사·지역·멤버 분류, 검색, 오른쪽 패널, 블록 편집, 첨부, 임시저장·댓글·책갈피를 제공한다. 현재 예시 자료 + 브라우저 IndexedDB 저장이며 실제 인증·권한·서버 저장·카페 이관은 미연결이다. 볼트 BNO-24부터 이어 읽는다. 과거 홈 디자인 기록은 아래에 보존한다.

2026-12-08. 분기 `codex/bni-one-index`, 기준 커밋 `0d1b9da`.

**현재 기준 — 2026-12-08 14:49 KST:** 밝은 Red 인덱스, 전국·상세 입체 지도, 챕터 유무별 단일 호버·선택 강조, 챕터 스크롤, 멤버십 패스·활동 라운지를 적용했다. 서비스 영역은 큰 행사·모임/제품 사진 스토어 카드, 간결한 4개 바로가기, Stay 준비 안내이며 사용자가 현재 단계 반영안으로 채택했다. 변경 과정은 볼트 BNO-21의 14개 이슈와 BNO-20 채택 기록부터 읽는다. 아래 운영 연결 한계는 유지된다.

## 실행

```powershell
npm ci --ignore-scripts --no-audit --no-fund
node scripts/run-one.mjs dev --hostname 127.0.0.1 --port 3011
node scripts/run-one.mjs build
node scripts/run-one.mjs start --hostname 127.0.0.1 --port 3012
```

기존 저장소의 `.env.production`에는 `NEXT_PUBLIC_STORE_BASE=`가 있어서 기본 `next build`는 Store 전용 주소 규칙을 사용한다. BNI ONE 검토에는 위 실행기를 사용한다. 실행기에서 `/store`를 명시하므로 `/`는 BNI ONE이다. **`wrangler.jsonc`는 기존 Store/Event 운영 설정이다. 이 작업본에서 배포 명령을 실행하지 않는다.** 별도 BNI ONE 배포 설정과 사용자 확인이 필요하다.

## 구현

- `/`: 승인한 지역 지도 + 멤버 여정 + Pay 중심 연결 섹션 + 갱신.
- `/training`: 기존 HUB 영상·프로그램·단계 구성을 재사용한 트레이닝 홈.
- `/training/programs`: 이전 강좌 목록. 2026년 6월 견본 자료 안내 유지.
- `/api/one/chapters`: Guardian 공개 챕터 원본을 JSON으로만 해석. 외부 코드를 실행하지 않는다.
- 지도는 첫 접속·5분 간격·탭 복귀 시 목록을 확인한다. 화면이 숨겨져 있으면 주기 조회를 건너뛴다. 오류·이전 자료·새 권역 매핑 누락 시 마지막 정상 자료 유지. 새 지역 경계는 운영 확인 후 매핑한다.
- 전국 도형과 상세 도형은 기존 승인 시안의 좌표를 재사용. 상세 경계는 SGIS 2020 자료이며 BNI 권역·실제 미팅 장소와 다르다.

## 현재 링크와 남은 연결

Pay, Store, Event, 기존 HUB 공지·매거진은 공개 주소로 연결한다. 자료실은 내부 `/library`, 챌린지는 현재 Guardian 주소를 임시 사용한다. 공간 대관은 로컬 `/reserve` 견본 화면이다. Welcome·Stay는 준비 안내만 표시한다.

`welcome.bnikorea.com`, `space.bnikorea.com`, `challenge.bnikorea.com`, `stay.bnikorea.com`은 12월 8일 확인 시 각각 `/ko/index`의 BNI 소개 페이지로 이어졌다. 서비스 연결 완료로 간주하지 않았다. 사용자 지정 주소 계획은 유지하며 실제 전환 후 링크를 교체한다. Cloudflare·운영 사이트는 변경하지 않았다.

본사 CMS, 통합 로그인, 회원 상태별 화면, 교육 실일정·실결제는 이번 화면 제작에 포함되지 않았다. 방문 버튼은 선택 안내 후 공식 `https://bnikorea.com/ko/joinus`로 이동하며 챕터 자동 입력은 하지 않는다.

## 검사

```powershell
node scripts/verify-one-catalog.mjs
npx tsc --noEmit
node scripts/run-one.mjs build
```

PC와 375px 모바일에서 연결 섹션·상세 지도·방문 안내·트레이닝 이동을 확인했다. 공개 목록 7개 지역·20개 권역·99개 챕터, 목록 작성일 2026-11-18. 실행 시 최신 원본으로 재확인한다.

볼트 인계: `C:\SEYOON\03. Projects\bni_hub\00 인덱스.md` → BNO-21(이슈별 전체 이력) → BNO-20(현재안 채택) → 해당 상세 노트. 코드·이미지를 볼트에 넣지 않는다. 현재 변경은 로컬 작업이며 원격 저장소에 올리지 않았다.

현재 스타일 원본은 `design/light-index.css`, `design/relief-map.css`, `design/service-directory.css`이며 `node scripts/build-relief-proposal.mjs`가 전체 시안과 앱용 스타일을 갱신한다. 서비스 목록·문구는 `lib/one/service-directory.json`, 실제 라운지는 `components/one/ActivityLounge.tsx`다. Black/Red 보관 원본과 첫 서비스 카드 시안은 `design/versions/2026-12-08`에 남아 있다.

## Library 구현·검사

- 화면: `app/library/page.tsx`, `components/library/LibraryWorkspace.tsx`와 CSS 모듈.
- 자료 구조·검색·검증: `lib/library/model.ts`. 브라우저 저장: `lib/library/storage.ts`.
- 검사: `node --test scripts/library-model.test.mjs` 4개 통과, 최종 `node scripts/run-one.mjs build` 통과.
- 1440px/375px 브라우저 확인, 검색·책갈피·댓글·블록 작성·지역 선택·초안 저장·새로고침 복원 확인. 첨부 복원·다운로드 SHA-256 일치.
- 개발 페이지 `/library`는 색인 제외. 실제 회원 자료 사용 전 서버 권한 검사·스토리지·백업을 연결한다. 역할 숫자만으로 상위 등급 자동 상속하지 않는다.
- Library 전용 도메인과 운영 배포는 미실행. 기존 Cloudflare 설정으로 바로 배포하지 않는다.

## Pay 통합 권한 후속 검사

- `node --test scripts/hub-policy.test.mjs scripts/library-model.test.mjs`: 10개 통과.
- `node scripts/run-one.mjs build`: 최종 수정 후 통과.
- 운영 빌드 서버 `node scripts/run-one.mjs start --hostname 127.0.0.1 --port 3012` 실행 후 `node scripts/verify-library-access.mjs`: 회원 안내만 제공, 조작한 쿼리·쿠키는 무효, 개발 예시는 404 확인.
- `PayAuthority`는 서버에서 세션 검증과 최신 Pay 자격을 조회할 계약이다. 현재 구현체 없음. 클라이언트 상태나 Store DB 권한으로 대신하지 않는다.
- 향후 실제 자료 저장소를 연결할 때 모든 목록·본문·댓글·파일 요청에 판정을 적용한다. 현재 예시 컴포넌트를 그대로 운영 회원 자료실로 전환하지 않는다.
- 실제 Bubble 필드·워크플로, 임원 유효 임기·지역·챕터 및 기존 7단계 역할 매핑은 확인 후 연결. 운영 변경 없음.
