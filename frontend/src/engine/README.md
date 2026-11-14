# 게임 엔진

React도 브라우저도 모르는 순수 TypeScript 코드입니다. 화면은 `index.ts`가 내보내는 것만 씁니다.

## 핵심 규칙 세 가지

1. **모든 진행은 `step(상태, 선택) → 다음 상태` 하나로 한다.** 받은 상태는 바꾸지 않고 새 상태를 돌려준다.
2. **난수는 `rng/rng.ts`만 쓴다.** `Math.random()`, `Date.now()`는 엔진 안에서 쓰지 않는다. 그래야 같은 시드와 같은 선택 기록이면 언제 다시 계산해도 같은 결과가 나온다 (`replay`).
3. **숫자는 코드에 흩어 두지 않는다.** GAME_RULES에서 확정된 숫자는 `model/rules.ts`, 아직 TBD인 숫자는 `src/content/tuning.ts`에 둔다. 기획이 바뀌면 숫자만 고친다.

## 흐름

```txt
createCareer(시드, 생성 입력)   ← 화면에서 새 선수를 만들 때. 고3 시즌(seasonNo 0)부터
   │
   ▼
[겨울 훈련]  train ×2  ── advance ──▶ 봄 대회 (황금사자기·청룡기)
[여름 훈련]  train ×2, special_training ×1  ── advance ──▶ 가을 대회 (대통령배·봉황대기) → 신인 드래프트
[드래프트 결과]  ── advance ──▶ 뽑힌 구단의 프로 1시즌

createGame(시드, 생성 입력)     ← 프로 1시즌부터 (테스트, 무작위 구단)
   │
   ▼
[스프링캠프]  train ×2  ── advance ──▶ 전반기 72경기 (SeasonSimulator → MatchSimulator × 72)
   │
   ▼
[올스타 브레이크]  train ×2, special_training ×1  ── advance ──▶ 후반기 72경기 → (포스트시즌) → 결산
   (전반기·후반기 도중 이벤트가 나오면 멈췄다가 event_choice로 답하면 이어서 치른다)
   │
   ▼
[시즌 결산]  (40~43세면 retirement_decision)  ── advance ──▶ 다음 시즌 또는 만 45세 의무 은퇴
```

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `game.ts` | 진입점: `createCareer`(고3부터), `createGame`(프로 1시즌부터), `step`, `stepWithLog`(진행 화면용 경기별 기록을 함께 돌려줌), `replay` |
| `model/values.ts` | 값 목록 (포지션, 아키타입, 능력치, 단계, 기록 구간 등) |
| `model/types.ts` | 상태·기록·선택의 타입 (`GameState`가 세이브에 그대로 들어간다) |
| `model/rules.ts` | GAME_RULES 확정 숫자 (시작 나이, 은퇴 나이, 경기 수) |
| `rng/rng.ts` | 시드 고정 난수 |
| `player/` | 선수 생성, OVR 계산, 잠재력 상한 |
| `match/` | MatchSimulator: 경기 하나의 결과와 선수 기록 |
| `season/` | SeasonSimulator: 구간별 경기 진행, 결산, 다음 시즌, 상태 변화, 타자 휴식, 리그 순위표, 이벤트, 수상(타이틀 경쟁), 이적, 고3 대회와 신인 드래프트(`highSchool.ts`) |
| `progression/` | 성장 공식(`growth.ts`), 훈련, 자연 성장과 황혼기 감소, 부상 확률, 효과 적용(`effects.ts`), 아이템 구매 |
| `autoPilot.ts` | 자동 진행에 쓰는 기본 선택 (화면의 자동 진행 버튼, 테스트) |

## 아직 임시인 것

`src/content/tuning.ts`의 모든 숫자, 그리고 아래 규칙은 FE.md 12장의 확인 요청이 정해지면 바꿉니다.

- 투수 포지션 `SP`/`RP` (ERD는 `P`, 💬E4)
- 투수 기록의 `er` 칸 (ERD에 없음, 💬E1). 출루율은 몸에 맞는 공·희생플라이 없이 계산 (💬E2)
- 1군/퓨처스 이동은 시즌 사이에만 (💬E5)
- 포스트시즌 진출: 1군이고 정규시즌 5위 이내 (💬G6)
- 리그 순위표, 아이템, 이벤트, 수상의 종류와 수치 (💬G11~G14), 타자 휴식 (💬G15)
- 훈련은 허브에서만, 허브당 2회 (💬G4)
- 부상 확률·기간, 시즌을 넘기는 부상은 시즌 아웃 (💬G7)
- 잠재력이 성장 속도에 영향을 주는 공식 (GAME_RULES 3.3·4.1과 다름, 💬G8)
- 시작 나이 18세 (GAME_RULES는 19세, 💬G9), 내구성의 나이 감소 (💬G10)
- 아직 없는 기능: 국내 FA 이적, 트레이드. WAR는 엔진이 아니라 `lib/stats.ts`가 시즌 기록으로 계산한다
