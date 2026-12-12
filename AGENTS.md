<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## BNI Pay 운영 반영

- Bubble BNI Pay는 **현재 Live에서 만든 Hotfix로만 배포**한다. Main에는 미발행 볼타 작업이 있으므로 Main 전체 배포·자동 Sync/병합으로 해결하지 않는다.
- Hub 연결 검토본은 Hotfix `03qzu`. 두 신규 인증 워크플로와 배포 검사에 필요한 기존 `set status text` 반환값의 optional 선언 수정 1건을 포함한다. 실제 운영 발행은 사용자 확인 후 진행한다. 상세는 `docs/PAY-HUB-AUTH.md`와 볼트 BNO-109·BNO-108, Pay BPO-59를 먼저 읽는다.
- Hub 테스트 배포는 `node scripts/hub-cloudflare.mjs deploy`와 `wrangler.hub-test.jsonc`를 사용한다. 기존 `wrangler.jsonc`는 Store/Event 운영용이다.
