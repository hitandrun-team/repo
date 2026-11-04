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

## 폴더

| 폴더 | 하는 일 | 하지 않는 일 |
| --- | --- | --- |
| `src/engine` | 게임 계산 (선수 생성, 경기·시즌 시뮬레이션, 훈련, 은퇴) | 화면, 저장, 네트워크 |
| `src/content` | 게임 데이터 (구단, 학교, 한국어 이름, 중계 문구, 아이템, 이벤트, 수상, **임시 수치**) | 계산 |
| `src/storage` | 자동 저장, 세이브 내보내기·가져오기, 세이브 형식 검사 | 게임 규칙 판단 |
| `src/lib` | 비율 지표 계산·표시 형식, 시드 생성, 경기 사건 문구 고르기 | 게임 규칙 판단 |
| `src/store` | 모든 화면이 함께 쓰는 게임 상태, 불러오기와 자동 저장 | 게임 규칙 판단 |
| `src/features` | 화면 단위 묶음 (홈, 선수 생성, 경기, 커리어, 설정) | 게임 규칙 판단 |
| `src/components` | 공통 UI 부품 (머리글, 테마 버튼, 기록 카드) | 게임 규칙 판단 |
| `src/app` | 화면 주소(라우트) | |
| `tests` | 테스트 | |

엔진 구조와 규칙은 [`src/engine/README.md`](src/engine/README.md)에, 지금까지의 진행 상황과 알려진 문제는 [`docs/PROGRESS.md`](docs/PROGRESS.md)에 있습니다.
