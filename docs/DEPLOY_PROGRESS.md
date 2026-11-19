# 배포 진행 상황

[배포 및 클라우드 아키텍처 결정서](히트앤런_배포_및_클라우드_아키텍처_결정서.md)를 따라 진행한 기록이다. 단계 번호는 결정서 12장 실행표 번호와 같다. 배포·인프라 담당은 수현이다.

비밀 값(SECRET_KEY, GOOGLE_CLIENT_SECRET, DATABASE_URL)은 이 문서에 적지 않는다.

마지막 갱신: 2026-11-19

## 지금 상태 한눈에

| 조각 | 상태 | 주소 |
|---|---|---|
| 프론트 | 게스트 전용으로 배포됨. main 병합 시 자동 배포 | https://hit-and-run.pages.dev |
| CI | GitHub Actions `ci / frontend`, `ci / backend` 동작. main은 아직 빨간색(`fix/ci-green` 병합 대기) | `.github/workflows/ci.yml` |
| API | 아직 안 올림 | - |
| DB | 아직 안 만듦 | - |

## 0. 코드 준비

| 단계 | 담당 | 상태 | 메모 |
|---|---|---|---|
| 0-1 CORS 환경 변수화, `pool_pre_ping`, `DEV_USER_ID` 제거 | 백엔드 | 완료 | CORS는 `settings.CORS_ORIGINS` 환경변수로 처리. `pool_pre_ping=True` 설정. `DEV_USER_ID`는 `frontend/src`에서 제거됨 |
| 0-1 시작 시 마이그레이션 제거(`APP_ENV=production`이면 건너뜀) | 백엔드 | 미착수 | `run_migrations()`에 `APP_ENV` 분기 없음. 운영 배포 전 반드시 추가해야 함 |
| 0-2 서버 커리어 삭제 버그, 자동 은퇴 확인 창 | 프론트 | 확인 필요 | PR #10·#17(충돌 선택 화면) 이후 결정서 10장 1·2번이 해소됐는지 다시 봐야 함 |
| 0-3 CI 워크플로 | 수현 | 완료 | PR #20. 결정서 초안에서 `actions/checkout@v5`, `setup-node@v5`, `setup-python@v6`로 올림(Node 20 지원 종료 대비) |
| main 초록색 만들기 | 수현 | 병합 대기 | `fix/ci-green` 브랜치 준비 완료(lint, state 버그, const, 은퇴 테스트 수정). PR 열어서 병합만 하면 됨 |
| 0-4 main 브랜치 보호 | 수현 | 대기 | main이 초록색이 된 뒤에 켠다. 지금 켜면 어떤 PR도 병합할 수 없다 |

## 1. 무료 시험 환경

| 단계 | 상태 | 메모 |
|---|---|---|
| 1-1 계정 준비 | Cloudflare 완료, Render 미착수 | Cloudflare GitHub 앱은 `aqqqas/hit-and-run` 하나만 허용 |
| 1-7 프론트(Pages) | 완료 | 아래 설정값. `NEXT_PUBLIC_API_URL`을 비워 두어 로그인·서버 저장 UI가 꺼진 게스트 전용 |
| 1-9 경로 점검 | 완료 | `/career`, `/play`, `/settings`, `/rankings` 직접 접속·새로고침 정상, `/abc`는 404 |
| 1-2 시험 DB | 미착수 | Singapore, Postgres 16, Free |
| 1-3 마이그레이션·시드 | 미착수 | CI backend에서 빈 DB 기준 `alembic upgrade head` + `seed.py` 성공은 확인(40초) |
| 1-4 ~ 1-6 API | 미착수 | 0-1 뒤 |
| 1-8 구글 로그인 | 미착수 | |
| 1-10 저장·복원 검증 | 미착수 | |

### Cloudflare Pages 설정값

| 항목 | 값 |
|---|---|
| Project name | `hit-and-run` |
| Production branch | `main` |
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | `frontend` |
| 환경 변수 | `NODE_VERSION=24` |

- main에 병합되면 운영 주소가 자동으로 새로 배포된다.
- 다른 브랜치를 push하면 미리보기 배포가 생긴다: `<브랜치이름>.hit-and-run.pages.dev`. PR에 Cloudflare Bot 댓글과 `Cloudflare Pages` 검사로 붙는다. 무료 빌드 월 500회를 같이 쓴다.

## 2. 운영 전환

미착수. 결정서 16장의 팀 결정(첫 공개 범위, 예산·결제 카드, 도메인, 리전, 자동 은퇴 동작)이 먼저다.

## CI가 찾아낸 문제 (2026-11-18)

CI를 처음 붙이자 그동안 아무도 몰랐던 문제가 드러났다. `fix/ci-green` PR에서 고친다.

- lint 오류 44개: 대부분 `frontend/tools/`, `frontend/art/`의 측정·그림용 CommonJS 스크립트. 게임 코드가 아니라 lint 대상에서 뺀다.
- `PendingUpload.tsx`, `ServerCareerRestore.tsx`: 충돌 선택 창의 "처리 중" 표시가 ref를 렌더 중에 읽어서 화면이 갱신되지 않았다. state로 바꾼다.
- `remote.ts`: `let` → `const`.
- `career.test.ts`: 커밋 603ae18이 자진 은퇴를 "프로 5시즌 이상"으로 바꿨는데 테스트가 그대로였다. 테스트를 새 규칙에 맞춘다.

## 겪은 일과 배운 점

- Cloudflare "Create" 화면 기본값이 Workers다. `Deploy command` 칸이 보이면 Workers 화면이므로 Back → "Looking to deploy Pages?"로 들어간다.
- 첫 Pages 배포가 "failed to start"로 시작조차 못 했다가 다시 시도해서 성공했다(빌드 오류가 아니라 연결 문제).
- PR의 CI는 PR 브랜치에 들어 있는 워크플로 파일로 돈다. `fix/training-help`(#21)는 `ci.yml`이 없는 main에서 브랜치를 따서 Actions가 돌지 않았고, "1 check passed"는 Cloudflare 미리보기였다.
- 저장소가 비공개라 GitHub Actions는 계정의 월 무료 분량을 쓴다. 결제 수단이 없으면 한도를 넘어도 과금 대신 검사가 멈춘다.

## 남은 할 일

- [ ] `fix/ci-green` PR 열어서 병합 → main 초록색 확인
- [ ] 0-4 main 브랜치 보호 (`ci / frontend`, `ci / backend` 필수)
- [ ] `run_migrations()`에 `APP_ENV=production` 건너뛰기 추가 (0-1 잔여)
- [ ] 0-2 서버 커리어 삭제 버그·자동 은퇴 확인 창 해소 여부 재확인
- [ ] Next.js 16.4.4 보안 경고 대응(빌드 로그에 표시됨). 의존성 업그레이드는 별도 PR
- [ ] Render 시험 DB·API (1-2 ~ 1-10)
