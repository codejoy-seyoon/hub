from pathlib import Path

vault = Path('C:/SEYOON/03. Projects/bni_hub')
time = '2026-12-08 11:37 KST'
notes = {
'BNO-07 기존 HUB의 트레이닝 홈 전환 (2026-12-08).md': '''---
type: worklog
project: bni-one
created: 2026-12-08
status: 로컬 구현과 화면 검증 완료
tags: [project/bni-one, 트레이닝, 작업노트]
---

# 기존 HUB의 트레이닝 홈 전환

## 요청 원문·시각

> 기존의 허브 홈 화면을 트레이닝용 홈 화면으로 활용하고,

요청일 2026-12-08. 정확한 발신 시각은 제공되지 않았다. 기록: {time}.

## 한 일

기존 HUB의 영상 배너, 문구 전환 효과, 프로그램 소개, 3단계 안내를 교육 홈으로 재사용했다. 건물 입구로 쓰던 방을 교육 안내실로 바꾸고, 새 BNI ONE을 전체 건물의 입구로 둔 셈이다.

- `app/training/page.tsx`: 기존 루트 홈을 복사한 뒤 교육용 문구로 조정했다. 교육 일정·강좌 목록·교육 소식·신청/주문 조회의 네 입구를 두었다.
- `app/training/programs/page.tsx`: 종전 `/training` 강좌 목록을 별도 경로로 보존했다. 이전 상세 페이지 `/training/[id]`는 유지한다.
- `components/Hero.tsx`: 트레이닝 표시와 CTA 주소·문구를 선택할 수 있게 했다. 기존 기본값은 유지한다.
- `components/training/TrainingShell.tsx`, `TrainingShell.module.css`: 교육 메뉴, BNI ONE으로 돌아가기, 모바일 메뉴, 본문 바로가기, 하단 메뉴를 추가했다.
- 교육 소식·일정에서 강좌로 가는 링크는 `/training/programs`로 조정했다.
- 기존 홈에 있던 검증되지 않은 글로벌 수치와 재생 기능 없는 장식 버튼은 교육 홈에 넣지 않았다.
- 목록에는 2026년 6월에 작성된 강좌 자료임을 표시했다. 실제 현재 모집 정보로 바꾸지는 않았다.

## 검사

- TypeScript 검사 통과.
- PC에서 교육 홈 → 강좌 목록 이동 확인.
- 375px 모바일에서 메뉴 열기·교육 경로·가로 넘침 없음 확인.
- 새 BNI ONE의 트레이닝 카드에서 이 교육 홈으로 이동 확인.

## 안 한 일·이유

- 실제 교육 일정·신청 가능 상태·Toss 결제 갱신은 하지 않았다. 기존 견본 데이터와 운영 데이터 연결을 별도로 맞춰야 한다.
- 교육 하위 도메인을 새로 정하지 않았다. 현재 내부 경로 `/training`을 사용한다.
- 원래 저장소 `C:/DEV/hub-store`와 과거 Desktop 사본을 수정·삭제하지 않았다. 개발 사본 `C:/DEV/bni-one`에서 작업했다.
- 운영 배포와 원격 저장소 전송을 하지 않았다.

## 결정 대기·다음 할 일

실제 교육 데이터 정본과 신청·결제 연결을 확인한다. 새 인덱스 구현은 [[BNO-09 BNI ONE 실제 인덱스와 챕터 갱신 구현 (2026-12-08)]] 참조.

미리보기: http://127.0.0.1:3011/training (이 PC의 실행 중인 개발 서버).

관련: [[00 인덱스]] · [[BNO-06 기존 HUB 페이지 실행과 진행 상태 확인 (2026-12-08)]]
''',
'BNO-08 Pay 중심 통합 플랫폼 디자인 반영 (2026-12-08).md': '''---
type: worklog
project: bni-one
created: 2026-12-08
status: 시안과 로컬 인덱스 반영 완료
tags: [project/bni-one, 디자인, 작업노트]
---

# Pay 중심 통합 플랫폼 디자인 반영

## 요청 원문·시각

> BNI ONE에서 BNI PAY와 멤버의 성장을 돕는 모든 연결. 에 있는 박스 모음 섹션은 , 이 도식도가 자연스럽게 반영되어야 해,
>
> 직관적이고 세련되게 연결된 하나의 플랫폼으로

요청일 2026-12-08. 정확한 발신 시각은 제공되지 않았다. 기록: {time}.

참고 이미지: `C:/Users/Gram/Desktop/스크린샷 2026-12-08 112225.png`. 사용자가 보낸 시스템 도식이다. 이미지 속 운영 상태·PG·OS·진행 중 표시는 참고 자료이며 이번 변경으로 그 기능을 구현했다는 뜻이 아니다. 이미지 원본은 이동·삭제하지 않았다. 볼트에는 경로만 남겼다.

## 어떻게 반영했나

떨어져 있던 Pay·온보딩·성장 서비스 섹션을 하나의 연결 영역으로 묶었다. 중심 역에서 여러 노선으로 이어지는 모습처럼, Pay에서 멤버 활동이 이어진다는 뜻을 화면에 담았다.

| 위치 | 구성 | 표현 |
|---|---|---|
| 위 | 트레이닝·게시판·매거진 | 동일한 카드, 세 입구가 중앙으로 모임 |
| 중심 | BNI Pay | 가장 진한 검정 배경, 가입·멤버십 확인 버튼 |
| 중심 아래 | Welcome | Pay 카드 안에서 신규 멤버의 다음 행동으로 연결 |
| 아래 | 자료실·공간 대관·스토어 | 중앙에서 다시 세 서비스로 이어짐 |
| 보조 영역 | 행사·컨퍼런스·챌린지·Stay | 짧은 가로 메뉴로 유지 |

- 헤드라인은 **멤버의 성장을 돕는 / 모든 연결.** 유지.
- 얇은 붉은 계열 연결선과 동일한 간격·아이콘·모서리를 사용했다.
- 모바일에서는 Pay와 Welcome을 먼저 보여주고, 하나의 세로 선을 따라 여섯 서비스를 이어 배치했다.
- 생애주기 메뉴의 방문·가입·온보딩·활동/성장·갱신 다섯 단계는 유지했다. 가입·온보딩 목적지는 새 중앙 영역 안에 들어간다.
- 도식의 시스템 운영선·PG·개발 상태·OS·데이터 파이프라인 문구는 방문자 화면에 노출하지 않았다. 통합 로그인·결제가 이미 완성됐다고 표시하지 않았다.

## 산출물

- 대화 시안: `C:/Users/Gram/.codex/visualizations/2026/12/07/01a24f0b-ebfb-7883-8fef-5dbe5a577bbc/bni-one-member-journey.html` (같은 파일 갱신).
- 이전 화면 보존: `C:/DEV/bni-one/design/before-platform.html`.
- 섹션 원본: `design/platform-section.html`, `design/platform-section.css`.
- 시안 갱신 도구: `scripts/update-one-preview.mjs`.
- 실제 앱: `components/one/ServicePlatform.tsx`, `components/one/one.css`, `components/one/app.css`.

## 검사와 결과

PC에서 상단 서비스 → Pay → 하단 서비스가 하나로 보이는지 확인했다. 375px 모바일에서는 Pay가 먼저 나오고 세로 연결선·카드가 겹치지 않으며 가로 넘침이 없었다. 시안의 서비스 설명 열기·닫기도 확인했다. 기존 지도 회귀 검사(7개 지역·20개 권역, 갱신·선택 유지·삭제된 챕터 선택 해제·오류 자료 보존)는 통과했다.

## 안 한 일·결정 대기·다음

디자인과 로컬 화면 연결까지 구현했다. 서비스 계정·권한·결제·본사 CMS의 실제 통합은 하지 않았다. 현재 운영 주소와 아직 연결되지 않은 주소를 구분한 구현 기록은 [[BNO-09 BNI ONE 실제 인덱스와 챕터 갱신 구현 (2026-12-08)]]을 따른다. 운영 사이트 배포·Cloudflare 변경·외부 전송은 없다.

관련: [[00 인덱스]] · [[BNO-03 디자인 초안부터 상세 지도까지 전체 작업 기록 (2026-12-08)]]
''',
'BNO-09 BNI ONE 실제 인덱스와 챕터 갱신 구현 (2026-12-08).md': '''---
type: worklog
project: bni-one
created: 2026-12-08
status: 로컬 구현·검증 완료, 운영 미배포
tags: [project/bni-one, 구현, 지도, 작업노트, 인계]
---

# BNI ONE 실제 인덱스와 챕터 갱신 구현

## 요청 원문·시각

앞선 **“이대로 제작 진행해”**, **“데이터가 업데이트 되는 역동적인 방식으로”** 지시를 이어 진행했다. 이번 **“기존의 허브 홈 화면을 트레이닝용 홈 화면으로 활용하고,”** 및 **“직관적이고 세련되게 연결된 하나의 플랫폼으로”** 변경을 함께 반영했다. 요청일 2026-12-08, 정확한 메시지 시각은 제공되지 않았다. 기록: {time}.

## 완료한 일

코드: `C:/DEV/bni-one`, 브랜치 `codex/bni-one-index`, 기존 기준 `0d1b9da`. 원래 `hub-store` 저장소는 그대로다. 새 루트 `/`를 BNI ONE으로 교체하고 옛 홈은 `/training`에 활용했다.

| 파일 | 역할 |
|---|---|
| `app/page.tsx` | BNI ONE 홈·검색 제목 |
| `components/one/OneHome.tsx` | 헤더·멤버 여정·갱신·출처 |
| `components/one/ServicePlatform.tsx` | Pay 중심 연결 서비스 |
| `components/one/ChapterExplorer.tsx` | 전국 → 권역 → 챕터, 선택·방문 안내 |
| `lib/one/map-data.json`, `national-map.json` | 승인 시안의 지도 좌표·마지막 확인 자료 |
| `lib/one/catalog.ts` | 공개 목록 검증·지도에 새 목록 합치기 |
| `app/api/one/chapters/route.ts` | 고정된 공개 자료 주소 조회 |
| `scripts/verify-one-catalog.mjs` | 추가·삭제·오류 입력 검사 |
| `scripts/run-one.mjs`, `BNI-ONE.md` | 다른 PC에서 실행하는 방법과 배포 주의점 |

지도는 React 화면으로 옮겼다. 원격 JavaScript를 실행하지 않고 `window.BNI_CHAPTERS = ...` 안의 JSON만 읽는다. 첫 접속, 5분 간격, 탭으로 돌아왔을 때 공개 목록을 확인한다. 보이지 않는 탭에서는 주기 조회를 건너뛴다. 원본은 `https://www.guardian-bnikorea.com/chapters.js`이며 본사 CMS 직접 연동은 아니다.

신규·삭제 챕터와 수량·확인일을 갱신한다. 유효한 선택은 유지하고 삭제된 챕터 선택은 해제한다. 조회 오류·이전 버전·잘못된 자료·매핑되지 않은 새 권역이면 마지막 정상 목록을 유지하고 확인 지연 안내를 보여준다. 처음 여는 사람에게도 저장된 확인 자료가 보인다. 새 권역의 지도 위치는 별도 매핑해야 한다.

공개 API 확인: 2026-12-08 11:34 KST, 7개 지역·20개 권역·99개 챕터. 원본 목록 작성일은 2026-11-18이며 오늘 새로 작성된 목록이라는 뜻은 아니다. 상세 경계는 SGIS 2020, BNI 권역은 대표 위치로 표시한다.

## 실제 목적지와 남은 주소 작업

| 기능 | 이번 로컬 연결 | 남은 일 |
|---|---|---|
| 가입·멤버십·갱신 | `pay.bnikorea.com` | 계정 상태별 직접 화면·통합 로그인 |
| 트레이닝 | `/training` | 실일정·실신청·교육 결제 |
| 게시판·매거진 | 기존 HUB `/Notice`, `/magazine` | 새 플랫폼 콘텐츠 연결 |
| 자료실 | 기존 공식 BNI 네이버 카페 | 새 자료실 주소·권한·이관 |
| 공간 | 로컬 `/reserve` | 실제 대관 앱과 `space.bnikorea.com` 연결 |
| 스토어·행사 | `store.bnikorea.com`, `event.bnikorea.com` | 서비스 간 계정·결제 정보 연동 |
| 챌린지 | 기존 `www.guardian-bnikorea.com` 임시 연결 | `challenge.bnikorea.com` 전환 |
| Welcome·Stay | 준비 안내 표시 | 실제 서비스 목적지 연결 |

`welcome`, `space`, `challenge`, `stay`의 새 도메인은 11:33~11:35 확인 시 각각 `/ko/index`로 이동하고 제목은 **BNI: 세상이 비즈니스하는 방법을 바꿉니다® | 한국어**였다. 각각의 서비스 연결이 완료됐다고 간주하지 않았다. 사용자 지정 도메인 계획을 취소한 것이 아니다. 게시판·매거진·Pay는 공개 주소의 HTTP 200 응답을 확인했다.

방문 신청은 선택한 챕터의 안내를 거쳐 공식 `https://bnikorea.com/ko/joinus`로 이동한다. 선택 챕터를 자동으로 넘기는 공식 규격은 확인하지 못해 자동 입력하지 않는다. 이 점을 안내에 적었다. 어떤 신청서도 제출하지 않았다.

## 검증

- TypeScript 통과.
- 일반 빌드 통과, BNI ONE 전용 실행기의 빌드도 확인한다.
- 공개 API에서 위 99개 목록 수신 확인.
- 검증 스크립트: 신규·삭제 반영, 원본 보존, 원격 코드 삽입·빈 목록·중복·이전 날짜·미등록 권역 차단 통과.
- PC: 플랫폼 연결 배치, 서울 → 마포 → 나이스 챕터 → 방문 안내 확인.
- 375px 모바일: 가로 넘침 없음, 상세 지도 1열 배치, Pay 우선 배치, 트레이닝 카드 → 교육 홈 이동 확인.
- 브라우저 오류·경고 로그 없음.

## 실행·배포 구분

개발 미리보기: http://127.0.0.1:3011/ (새 인덱스), http://127.0.0.1:3011/training (교육 홈).

```powershell
cd C:/DEV/bni-one
node scripts/run-one.mjs dev --hostname 127.0.0.1 --port 3011
node scripts/run-one.mjs build
```

기존 `.env.production`에는 Store 전용 주소 설정이 있다. BNI ONE 실행기는 `NEXT_PUBLIC_STORE_BASE=/store`를 지정해 새 홈을 보여준다. `wrangler.jsonc`는 아직 기존 Store/Event Worker 설정이므로 이 상태로 배포하지 않는다. 기존 저장소에 포함된 공개 환경 설정은 남아 있으며 별도 운영 비밀키를 복사·추가하지 않았다.

## 안 한 일·결정 대기·다음 할 일

운영 배포·Cloudflare·Bubble 변경·원격 push·결제·외부 발송은 하지 않았다. 소스 변경은 아직 로컬 작업 상태다. 이미지·영상 신규 생성은 없고 볼트에는 텍스트만 저장했다.

다음은 새 도메인을 실제 각 앱으로 연결할 대상 확인, Welcome/Stay 실목적지, 교육 원본 데이터, 공통 회원·권한·결제 설계, `admin.bnikorea.com`의 공식 연동 방법이다. 먼저 화면을 검토하고 운영 배포는 구체적인 설정·결과를 준비한 뒤 사용자 확인을 받는다.

관련: [[00 인덱스]] · [[BNO-07 기존 HUB의 트레이닝 홈 전환 (2026-12-08)]] · [[BNO-08 Pay 중심 통합 플랫폼 디자인 반영 (2026-12-08)]]
'''
}
for name, content in notes.items():
    (vault / name).write_text(content.replace('{time}', time), encoding='utf-8')

requests = vault / 'BNO-01 요청 원문과 결정 전체 이력 (2026-12-08).md'
text = requests.read_text(encoding='utf-8')
marker = '\n## 25번에서 전달한 이용자 발언 전문'
rows = '''| 32 | 12-08 | “기존 허브 플랫폼으로 페이지 작업 하던게 있어?” | 기존 코드·작업 기록 확인. BNO-06 |
| 33 | 12-08 | “기존 작업하던 페이지가 어디까지 진행됐는지 띄워봐” | 개발 사본에서 기존 화면 실행·열기. BNO-06 |
| 34 | 12-08 | “기존의 허브 홈 화면을 트레이닝용 홈 화면으로 활용하고,” | 옛 홈을 `/training`으로 전환, 강좌 목록 별도 보존. BNO-07 |
| 35 | 12-08 | “BNI ONE에서 BNI PAY와 멤버의 성장을 돕는 모든 연결. 에 있는 박스 모음 섹션은 , 이 도식도가 자연스럽게 반영되어야 해,” / “직관적이고 세련되게 연결된 하나의 플랫폼으로” | Pay 중심 연결 구조로 시안·실제 로컬 인덱스 변경. BNO-08~09 |
'''
if '| 35 |' not in text:
    text = text.replace(marker, rows + marker)
    text = text.replace('## 첨부 자료\n', '## 첨부 자료\n\n- 추가 도식: `C:/Users/Gram/Desktop/스크린샷 2026-12-08 112225.png`. Pay 중심 시스템 연결을 화면 디자인에 반영하라는 사용자 요청의 참고 자료. BNO-08.\n')
    text += '\n## 후속 갱신 — 2026-12-08 11:37 KST\n\n현재 요청 원장은 35개 묶음이다. 이전 31개 기록은 작성 당시 범위이며 이후 4개를 추가했다. 실제 로컬 구현·자동 챕터 목록 확인까지 진행했고 운영 배포는 하지 않았다. [[BNO-09 BNI ONE 실제 인덱스와 챕터 갱신 구현 (2026-12-08)]]을 따른다.\n'
    requests.write_text(text, encoding='utf-8')

index = vault / '00 인덱스.md'
text = index.read_text(encoding='utf-8')
text = text.replace('phase: 승인 시안 제작 준비', 'phase: 로컬 인덱스 구현·검증 완료, 운영 미배포')
text = text.replace('# BNI ONE\n', '# BNI ONE\n\n> **최신 — 2026-12-08 11:37 KST:** 실제 로컬 `/`는 BNI ONE으로, 기존 홈은 `/training`으로 전환했다. Pay 중심 연결 섹션·전국/상세 지도·공개 챕터 자동 확인을 구현했다. [[BNO-09 BNI ONE 실제 인덱스와 챕터 갱신 구현 (2026-12-08)|현재 상태·실행법·남은 연결]]. 운영 배포·DNS 변경은 없다. 아래 과거 기록의 “앱 코드 변경 없음”은 당시 상태다.\n', 1)
text = text.replace('리뉴얼 출발부터 제작 지시까지 31개 요청 묶음', '리뉴얼 출발부터 최신 디자인 변경까지 35개 요청 묶음')
table = '\n'.join(f'| [[{name[:-3]}]] | {desc} |' for name, desc in zip(notes, ['기존 홈 재사용·교육 메뉴·강좌 목록 보존', '첨부 도식에 따른 Pay 중심 연결 디자인', '실제 인덱스·챕터 갱신·검사·운영 연결 대기']))
text = text.replace('\n## 확정한 디자인', '\n' + table + '\n\n## 확정한 디자인')
text = text.replace('**운영 원본 자동 연결은 아직 하지 않았다.**', '**로컬 앱은 Guardian 공개 목록을 자동 확인한다. 본사 CMS 직접 연동은 별도다.**')
text = text.replace('## 작업 기록\n', '## 작업 기록\n\n- 2026-12-08 11:37: 기존 홈을 트레이닝으로 전환(BNO-07), 첨부 도식을 Pay 중심 연결 디자인으로 반영(BNO-08), 실제 인덱스·챕터 자료 확인과 로컬 검사 완료(BNO-09).\n')
start = text.index('## 다음 작업')
text = text[:start] + '''## 다음 작업

1. 로컬 인덱스에서 새 연결 구조를 검토한다.
2. 서비스별 실제 앱 목적지와 새 도메인 연결, Welcome·Stay, 교육 실일정·결제를 이어 붙인다.
3. 본사 CMS·공통 회원·권한 연동 방법을 확인한다.
4. 운영 배포·Cloudflare 변경은 별도 배포 설정을 준비하고 사용자 확인 후 진행한다.
'''
index.write_text(text, encoding='utf-8')

for name in ['BNO-03 디자인 초안부터 상세 지도까지 전체 작업 기록 (2026-12-08).md', 'BNO-05 제작 착수 현황과 다음 작업 (2026-12-08).md', 'BNO-06 기존 HUB 페이지 실행과 진행 상태 확인 (2026-12-08).md']:
    path = vault / name
    text = path.read_text(encoding='utf-8')
    title_end = text.index('\n', text.index('\n# ') + 1)
    text = text[:title_end] + '\n\n> **후속 갱신 — 2026-12-08 11:37:** 기존 홈의 트레이닝 전환, Pay 중심 연결 디자인, 실제 로컬 BNI ONE 인덱스 구현까지 진행했다. 아래 기록은 당시 상태로 보존한다. 최신 상태는 [[BNO-09 BNI ONE 실제 인덱스와 챕터 갱신 구현 (2026-12-08)]]을 먼저 읽는다.\n' + text[title_end:]
    path.write_text(text, encoding='utf-8')

print('BNO-07~09 생성, 요청 35개·인덱스·이전 상태 인계 링크 갱신 완료')
