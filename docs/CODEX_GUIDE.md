# Codex 작업 지침 (히트앤런 프론트엔드)

이 저장소에서 작업하는 코딩 에이전트(Codex 등)를 위한 설계 지침이다. 작업을 시작하기 전에 끝까지 읽는다.
배포 외 작업의 기준 브랜치는 `dev`다. 현재 병역·국가대표 작업은 엔진 0.32.0, 세이브 형식 v21이며 어린 선수 차출은 `docs/NATIONAL_032.md`, 헤어 14종은 `frontend/art/hair/README.md`, 대표팀 연출은 `docs/NATIONAL_031.md`, 주요 흐름은 `docs/REFINEMENT_030.md`에 정리했다. 병역 기본 규칙은 `docs/MILITARY_029.md`를 참고한다. 일본 기반은 `docs/JAPAN_LEAGUES_028.md`를 참고한다.

## 0. 브랜치 운영

- 사용자 지시(2026-11-19)에 따라 기능 추가·버그 수정·디자인·문서 등 **배포 외 변경은 최신 `origin/dev`에서 별도 작업 브랜치를 만든다.** 기본 이름은 `codex/작업명`으로 한다.
- 작업 시작 전 원격 상태를 갱신하고, 기존 미커밋 파일을 보존한다. `main`에서 일반 작업 브랜치를 만들지 않는다.
- 일반 작업의 **PR 대상과 병합 대상은 `dev`**다. 사용자가 별도 대상을 지정하지 않고 커밋·푸시·병합을 요청해도 이 기준을 따른다.
- `main`은 배포용으로 구분한다. 배포 작업은 사용자가 요청한 배포 범위와 대상에 맞춰 진행하며, 일반 변경을 임의로 `main`에 병합하거나 배포하지 않는다.
- `dev`와 `main`에 직접 커밋하지 않는다. 작업 브랜치에서 변경하고, 병합은 사용자가 요청한 범위에서 진행한다.

## 1. 먼저 읽을 문서

| 문서 | 내용 |
| --- | --- |
| `frontend/docs/PROGRESS.md` | 지금까지 한 일, 날짜별 변경, 세이브 형식 변천 |
| `docs/FE.md` | 화면 설계. 12.2절 G1~G59는 게임 규칙 결정 기록, 12.1절 E1~E38는 백엔드 요청 |
| `frontend/src/engine/README.md` | 엔진 구조 |
| `docs/BACKEND_CAREER_EXTENSION.md` | 은퇴 후 진로·목표 인센티브의 백엔드 연동 설계 (제안 단계) |
| `frontend/AGENTS.md` | Next.js 16 주의사항. 이 버전은 예전 Next.js와 다르니 `node_modules/next/dist/docs/`를 먼저 본다 |

## 2. 하지 말 것

- **`backend/` 폴더는 고치지 않는다.** 백엔드는 팀원이 맡는다. 서버 쪽 변경이 필요하면 `docs/FE.md` 12.1절에 요청(E 번호)을 더하거나 설계 문서를 쓴다.
- **아직 없는 서버 기능을 있는 것처럼 쓰지 않는다.** 새 필드를 기존 API로 보내지 않고, "서버에 저장됐다"고 표시하지 않는다.
- **비밀 값은 다루지 않는다.** `.env`의 `SECRET_KEY`, `GOOGLE_CLIENT_SECRET`, DB 비밀번호는 읽거나 커밋하거나 출력하지 않는다. 프론트 `.env.local`에는 공개 값(`NEXT_PUBLIC_*`)만 둔다.
- **올리면 안 되는 파일은 커밋하지 않는다:** `.DS_Store`, `.claude/`, `test-saves/`.
- **기준 브랜치에 직접 커밋하지 않는다.** 작업 브랜치에서만 커밋하고, 일반 변경의 PR·병합 대상은 `dev`로 한다. 사용자 요청 없이 병합하거나 배포하지 않는다.
- **새 패키지를 함부로 더하지 않는다.** 몇 줄이면 되는 일에 의존성을 더하지 않는다.

## 3. 구조와 규칙

### 엔진과 화면을 나눈다

```text
frontend/src/
├── engine/      순수 TypeScript 게임 엔진. React·브라우저 API를 쓰지 않는다
├── content/     데이터와 수치: tuning.ts(밸런스 수치), awards.ts, goals.ts, postCareer.ts, events.ts, teams.ts …
├── lib/         화면에 쓰는 계산(통계, 이야기, 카드). 저장하지 않고 기록에서 다시 계산한다
├── features/    화면(React, CSS Modules)
├── storage/     세이브 스키마(zod)와 마이그레이션, 서버 통신
└── store/       게임 상태 reducer
```

- **게임 결과는 엔진만 정한다.** 화면은 결과를 보여 주기만 한다. 연출(애니메이션)이 결과를 바꾸거나 다시 계산하면 안 된다.
- **난수는 엔진의 시드 RNG만 쓴다.** `engine/rng/rng.ts`의 `createRng`, `chance`, `pick`을 쓰고, `Math.random()`은 쓰지 않는다. 같은 시드와 선택 기록(actions)이면 결과가 같아야 한다.
  - 엔진 밖에서 고정된 무작위가 필요하면 `createRng(seedToState(\`${seed}:용도\`))`처럼 따로 만든다. 예: 에필로그 문장.
- **사용자의 선택은 `Action`으로 만든다.** `engine/model/types.ts`의 `Action`에 더하고, `engine/game.ts`의 `stepWithLog`에서 처리한다. 저장 스키마 `storage/saveFile.ts`의 `action`에도 함께 더한다.
- **수치는 `content/tuning.ts`에 둔다.** 코드에 확률·금액을 직접 적지 않는다. 바꾼 수치에는 왜 그 값인지, 측정했다면 측정값과 날짜를 주석으로 남긴다.
- **저장은 꼭 필요한 것만 한다.** 기록으로 계산할 수 있는 값(WAR, 통산, 대표 시즌, 이야기 문장)은 저장하지 않는다. 사용자의 선택과 다시 만들 수 없는 결과만 저장한다.

### 세이브 형식을 바꿀 때

1. `engine/model/types.ts`의 `GameState`(또는 하위 타입)를 고친다.
2. `storage/saveFile.ts`의 zod 스키마를 고친다. 이 단계를 빼먹으면 타입 검사에서 걸린다.
3. `storage/migrate.ts`의 `SAVE_VERSION`을 올리고 "vN → vN+1" 변환을 더한다.
   - 예전 세이브의 값은 보존한다.
   - 알 수 없는 값은 추정하지 않고 기본값(0, 빈 배열, 없음)으로 둔다.
4. `tests/storage/save.test.ts`에 변환 테스트를 더한다. `tests/store/gameReducer.test.ts`의 `saveVersion` 상수도 함께 맞춘다.
5. 엔진 동작이 바뀌면 `engine/model/rules.ts`의 `ENGINE_VERSION`을 올린다.

### 화면 디자인: "기록지와 잉크"

- **팔레트:** 크림색 종이 바탕, 먹색 글자, 강조는 남색 잉크(`--accent`) 하나만 쓴다. 다크 모드는 야간 경기 느낌이다. 색은 `src/app/globals.css`의 토큰만 쓴다.
- **빨간 실밥(`--stitch`):** 지금 진행 중인 것에만 쓴다. 진행 중인 시즌, 판정 중 같은 표시다.
- **브론즈(`--sub` 계열):** 수상, 우승, 목표 달성 같은 특별한 순간에만 쓴다. 일반 이벤트, 이동 표시, 지나간 이정표는 중성색으로 둔다.
- **쓰지 않는 것:**
  - 그라데이션, 빛나는 그림자, 이모지 아이콘
  - 굵은(700 이상) 제목
  - 대문자로 넓게 띄운 라벨
- **글꼴:** 큰 제목과 숫자는 `--font-title`, 숫자에는 `font-variant-numeric: tabular-nums`를 쓴다.
- **간격:** 4px 단위로 맞추고, 같은 종류는 같은 크기로 둔다.
- **스타일 파일:** 공통 카드·표·버튼은 `components/game.module.css`, 팝업은 `features/play/modal.module.css`, 기능별 스타일은 그 폴더의 `*.module.css`에 둔다.
- **팝업과 연출:**
  - 건너뛰기 버튼을 둔다.
  - '동작 줄이기'(`lib/motion.ts`의 `useReducedMotion`, CSS `prefers-reduced-motion`)를 켜면 바로 결과를 보여 준다.
  - 중복 클릭으로 같은 행동이 두 번 가지 않게 `useRef`로 막는다.
- **화면 너비:** 320·375·390px 휴대폰에서 줄바꿈과 넘침이 없어야 한다.
  - 한글 낱말은 `word-break: keep-all`로 쪼개지지 않게 한다.
  - 숫자 묶음은 `white-space: nowrap`으로 한 줄에 둔다.

### 문구

- 사용자 요청(2026-11-15)에 따라 OVR 컷·경기력 수식·올스타 선정 계산 설명은 화면에 노출하지 않는다. 강화 비용/확률/효과와 실제 기록은 표시한다.
- 화면 글은 한국어 존댓말 "~해요"체로 쓰고, 짧고 구체적으로 적는다. 느낌표는 쓰지 않는다.
- 올스타의 가상 커뮤니티 댓글은 사용자 요청(2026-11-15)에 따라 짧은 구어체·반말·`ㅋㅋ` 등을 쓴다. 안내 문구와 댓글을 구분한다.
- 게임 로직이 보장하지 않는 것(출전 보장 등)을 약속하는 표현을 쓰지 않는다.
- 실제 기록과 가상 이야기(에필로그 등)는 화면에서 나눠 보여 준다.

### 코드

- 주석은 한국어로, 코드만 보고 알 수 없는 "왜"만 적는다.
- 기존에 있는 함수와 컴포넌트를 먼저 찾아 쓴다. 예: `lib/stats.ts`(타율·WAR·금액 형식), `lib/story.ts`(이야기 계산), `components/StatCards.tsx`, `components/TeamName.tsx`, `components/PlayerAvatar.tsx`.
- **Prettier로 파일 전체를 다시 쓰지 않는다.** 저장소는 Prettier 형식이 아니라서 줄바꿈이 크게 바뀐다. 바꾼 부분만 고친다.

## 4. 확인 명령

모두 `frontend` 폴더에서 실행한다.

```bash
npx vitest run
```

```bash
npx tsc --noEmit -p .
```

```bash
npm run lint
```

```bash
npm run build
```

- 테스트는 `tests/engine`, `tests/lib`, `tests/storage`, `tests/store`에 있다. 새 로직(분기, 계산, 저장 형식)에는 작은 테스트를 하나씩 더한다.
- ESLint는 CI와 같은 `npm run lint`로 실행한다. `src tests`만 검사하면 `art`·`tools`의 오류를 놓친다. CommonJS 도구의 `require` 예외는 해당 `.cjs` 파일에만 적용하며, 브라우저 코드의 검사 규칙은 유지한다.
- 밸런스를 바꾸면 여러 시드로 돌려 변경 전후의 평균과 분포를 비교한다. 수상, WAR, 이적, 연봉, 목표 달성 빈도에 미치는 영향도 함께 기록한다(`docs/FE.md` G37 참고).

## 5. 마무리

1. 위 네 명령이 모두 통과하는지 확인한다.
2. 게임 규칙을 바꿨으면 `docs/FE.md` 12.2절에 G 번호로 결정을 남긴다.
3. `frontend/docs/PROGRESS.md` 맨 위 표에 한 줄을 더하고, 머리말의 엔진·세이브 버전을 고친다.
4. 커밋 메시지는 저장소 형식(`Feat : …`, `Fix : …`, `Design : …`)으로 쓰고 무엇을 바꿨는지 한국어로 적는다.
5. `backend/`가 바뀌지 않았는지 `git status`로 확인한다.
6. 완료 보고에는 바꾼 것, 바꾸지 않은 것과 이유, 검증 결과, 확인하지 못한 것(예: 화면을 직접 보지 못함)을 나눠 적는다.
