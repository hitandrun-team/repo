# 히트앤런 프론트엔드

야구 선수 커리어 시뮬레이션 웹게임의 화면과 게임 엔진입니다. 설계는 [`docs/FE.md`](../docs/FE.md)를 따릅니다.

- Next.js 16 (App Router) + React 19 + TypeScript
- 정적 내보내기(`output: "export"`): 서버 없이 `out/` 폴더의 파일만으로 동작
- 테스트: Vitest

## 실행

Node.js 24 이상이 필요합니다.

```bash
npm install
```

```bash
npm run dev
```

http://localhost:3000 에서 게임이 열립니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 (코드를 고치면 바로 반영) |
| `npm test` | 엔진·기록 계산 테스트 |
| `npm run test:watch` | 파일을 고칠 때마다 테스트 다시 실행 |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm run lint` | ESLint 코드 검사 |
| `npm run build` | 정적 사이트 빌드 (`out/` 폴더 생성) |

### 백엔드와 연결해 보기 (개발용)

`frontend/.env.local` 파일에 아래 두 줄을 적고 개발 서버를 다시 켜면, 설정 화면에 "서버 저장 (개발용)" 카드가 생깁니다. 파일이 없으면 서버 기능은 꺼져 있습니다.

```text
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_DEV_USER_ID=1
NEXT_PUBLIC_GOOGLE_CLIENT_ID=구글_클라우드에서_받은_클라이언트_ID
```

- 구글 로그인은 Google Cloud의 OAuth 클라이언트가 있어야 합니다. 승인된 리디렉션 URI는 `http://localhost:3000/auth/google/callback`이고, 백엔드 `.env`의 `GOOGLE_REDIRECT_URI`와 같아야 합니다. 클라이언트 보안 비밀은 백엔드 `.env`에만 넣습니다.
- 로그인하지 않았으면 `NEXT_PUBLIC_DEV_USER_ID` 번호로 보냅니다.

- 백엔드(`backend/`)와 DB가 켜져 있어야 하고, DB `users` 표에 그 번호의 사용자가 있어야 합니다.
- 백엔드가 `http://localhost:3000`에서 온 요청만 받으므로 게임도 이 주소로 엽니다 (`127.0.0.1:3000`은 막힙니다).
- `NEXT_PUBLIC_`으로 시작하는 값은 빌드 결과에 그대로 들어가 누구나 볼 수 있습니다. 비밀 값은 넣지 않습니다.

## 폴더

| 폴더 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| `src/engine` | 게임 계산 (선수 생성, 경기·시즌 시뮬레이션, 훈련, 은퇴) | 화면, 저장, 네트워크 |
| `src/content` | 게임 데이터 (구단, 학교, 한국어 이름, 중계 문구, 아이템, 이벤트, 수상, 선수 외형, **임시 수치**) | 계산 |
| `src/storage` | 자동 저장, 세이브 내보내기·가져오기, 세이브 형식 검사, 백엔드 연결(`remote.ts`) | 게임 규칙 판단 |
| `src/lib` | 비율 지표 계산·표시 형식, 시드 생성, 경기 사건 문구 고르기, 선수 그림과 동작(`character`) | 게임 규칙 판단 |
| `src/store` | 모든 화면이 함께 쓰는 게임 상태, 불러오기와 자동 저장 | 게임 규칙 판단 |
| `src/features` | 화면 단위 묶음 (홈, 선수 생성, 경기, 커리어, 설정) | 게임 규칙 판단 |
| `src/components` | 공통 UI 부품 (머리글, 테마 버튼, 기록 카드) | 게임 규칙 판단 |
| `src/app` | 화면 주소(라우트) | |
| `tests` | 테스트 | |
| `art` | 아이템 그림, 구단 엠블럼, 효과를 PNG로 뽑는 스크립트 | 게임 실행 (만들어 둔 PNG만 `public/items`, `public/teams`, `public/ui`, `public/fx`에서 쓴다) |

엔진 구조와 규칙은 [`src/engine/README.md`](src/engine/README.md)에, 지금까지의 진행 상황과 알려진 문제는 [`docs/PROGRESS.md`](docs/PROGRESS.md)에 있습니다.

## 아이템 그림 다시 뽑기

아이템 그림과 구단 엠블럼은 [pixelfx](https://github.com/patch-gg/pixelfx)(MIT 라이선스) 방식으로 `art/item-art.mjs`, `art/team-art.mjs`에 코드로 그립니다. 그림을 추가하거나 고친 뒤에만 필요합니다. 엠블럼과 상점·트로피 그림(`public/ui`)은 `node art/render-teams.mjs ../../pixelfx`로 뽑습니다. pixelfx는 프로젝트 패키지가 아니라서, 저장소를 받아 둔 폴더를 넘깁니다.

```bash
git clone https://github.com/patch-gg/pixelfx ../../pixelfx
```

```bash
node art/render-items.mjs ../../pixelfx
```

`public/items`에 PNG가 다시 만들어집니다. 뒤에 경로를 하나 더 붙이면 모든 그림을 한 장에 모은 확인용 PNG도 만듭니다.

효과(`public/fx`의 스윙 불꽃, MVP 축하 불꽃놀이, 머리글 제목 옆 홈런)는 같은 폴더로 다시 뽑습니다. Next.js와 함께 설치된 `sharp`가 있으면 색 수를 줄여 파일을 작게 저장합니다 (불꽃놀이 약 200KB). 크기와 장 수는 `src/lib/character/effects.ts`에 있습니다. 홈런 효과처럼 pixelfx에 없는 효과는 `art/fx/<이름>.mjs`에 pixelfx 형식으로 직접 만들고, `source`를 `local:<이름>`으로 적습니다.

```bash
node art/render-fx.mjs ../../pixelfx
```

하나만 다시 뽑을 때는 효과 이름을 붙입니다.

```bash
node art/render-fx.mjs ../../pixelfx logo-homerun
```

### 입단식·에필로그 장면

[pixelfx](https://github.com/patch-gg/pixelfx) 0.3.1 (MIT)의 Painter로 시트를 생성합니다. 무대·소품은 `art/fx/ceremony.mjs`와 `art/post-career-designs.mjs`, 얼굴부터 양복까지 인물 전체는 `lib/character/avatar.ts`의 공통 렌더러를 사용합니다.

```bash
node art/render-ceremonies.mjs ../../pixelfx
```

은퇴 후 진로 9개 배경은 별도 픽셀 아트 MCP로 제작하며 [재생성 방법·편집 원본](art/ceremonies/README.md)을 참고합니다.

`public/fx/ceremonies`의 장면은 `CeremonyScene`이 재생하며, 건너뛰기·동작 줄이기를 지원합니다. 디자인 점검은 [unslop](https://github.com/heydamir/unslop) (Damir Sokolovsky, CC BY 4.0)의 순서를 따릅니다.
