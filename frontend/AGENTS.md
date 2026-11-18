<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 이 프로젝트의 작업 지침

작업을 시작하기 전에 [`docs/CODEX_GUIDE.md`](../docs/CODEX_GUIDE.md)를 읽는다. 백엔드(`backend/`)는 고치지 않는다.

배포 외 변경은 최신 `origin/dev`에서 별도 작업 브랜치(기본 `codex/작업명`)를 만들고, PR·병합 대상도 `dev`로 한다. `main`은 배포용으로 구분하며, 일반 변경을 `main`에 직접 커밋하거나 병합하지 않는다.
