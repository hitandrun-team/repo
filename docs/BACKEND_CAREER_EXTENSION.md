# 백엔드 연동 설계: 은퇴 후 진로 · 시즌 목표 인센티브

> 작성 2026-11-14 · 프론트 브랜치 `feat/defense-war-career` · 엔진 0.23.0 · 세이브 형식 v15
> 이 문서는 **설계 제안**이다. 백엔드 코드·DB 스키마·마이그레이션·API는 바꾸지 않았다. 구현과 최종 결정은 백엔드 담당 팀원이 한다.

문서에서는 두 가지를 구분한다.

- **확인한 사실 (현재):** 이 브랜치의 `backend/` 코드를 직접 읽고 확인한 것
- **제안:** 새로 만들자고 제안하는 것. 아직 존재하지 않는다

---

## 1. 기능 목적

| 기능 | 목적 | 프론트 상태 |
| --- | --- | --- |
| 은퇴 후 진로 (💬G39) | 은퇴한 선수가 다음 삶(유튜버·감독·코치 등)을 하나 고르고, 그 진로의 짧은 에필로그를 본다. 커리어 카드에 "은퇴 후 유튜버"처럼 표시한다 | 구현 완료, 브라우저 저장만 |
| 시즌 목표 인센티브 (💬G38) | 스프링캠프에서 시즌 목표를 하나 고르면 구단주 보너스가 약속된다. 시즌 결산에서 정규시즌 기록으로 판정해 이루면 한 번 지급한다 | 구현 완료, 브라우저 저장만 |

---

## 2. 확인한 사실 (현재 백엔드)

### 테이블 (`backend/app/models/`)

- **`careers`:** 선수 기본 정보와 커리어 상태를 담는다.
  - 칸: `id`, `user_id`, `name`, `position`, `role`, `archetype`, `bats`, `throws`, `potential`, `status`, `retire_reason`, `seed`, `engine_version`, `rules_version`, `created_at`, `retired_at`
  - 은퇴 후 진로 칸은 **없다**.
- **`career_saves`:** 커리어당 세이브 한 줄이다.
  - 칸: `career_id`(PK), `save_version`, `actions`(JSONB), `snapshot`(JSONB), `verified_until`, `updated_at`
- **`career_seasons`:** 시즌 한 줄씩 저장한다.
  - 칸: `id`, `career_id`, `season_no`, `year`, `age`, `team_id`, `level`, `ovr_end`
  - 시즌 목표·인센티브 칸은 **없다**.
- **`season_batting_stats` / `season_pitching_stats`:** 구간(split)별 기록이다.
- **마이그레이션 (`backend/migrations/versions/`):** 세 개가 있다.
  - `a2c9b505a7a7_init`
  - `6fbd3e301438_add_er_to_season_pitching_stats`
  - `b1c2d3e4f5a6_add_refresh_token_to_users`

### API (`backend/app/api/v1/`)

| 메서드·경로 | 동작 | 이 기능과의 관계 |
| --- | --- | --- |
| `POST /careers` | 커리어 생성 | 없음 |
| `GET /careers/me` | 활성(`status = "active"`) 커리어만 돌려준다 | — |
| `POST /careers/me/retirement` | 본문 `{retire_reason}`. 활성 커리어를 은퇴 처리한다 | 진로 칸을 받지 않는다 |
| `PUT /careers/me/save` | 본문 `{save_version, actions, snapshot}`. **활성 커리어에만** 저장한다 (`get_my_career`가 활성 커리어만 찾는다) | 은퇴한 커리어의 세이브는 지금 이 API로 고칠 수 없다 |
| `GET /careers/me/retired` | 은퇴 커리어 목록 (기본 칸) | 진로 칸이 없다 |
| `POST /seasons/records` | 시즌 기록 제출 (`SeasonRecordSubmitRequest`) | 목표·인센티브 칸이 없다. 프론트는 아직 이 API를 부르지 않는다 |

### 프론트의 업로드 흐름 (`frontend/src/storage/remote.ts` `pushCareer`)

- 세이브 전체를 `PUT /careers/me/save`로 올린다. `snapshot`은 `saveVersion`과 `actions`를 뺀 세이브 나머지(`createdWith`, `state` 등)다.
- 은퇴한 커리어가 이미 서버에 있으면 아무것도 다시 올리지 않고 끝낸다.
- 그래서 **은퇴한 뒤에 고른 진로는 지금 서버로 가지 않는다**.

---

## 3. 프론트에 저장되는 값 (세이브 v15)

서사 본문과 애니메이션 데이터는 **어디에도 저장하지 않는다**. 저장하는 것은 아래 코드와 숫자뿐이다.

| 위치 (세이브 JSON) | 이름 | 타입 | 뜻 |
| --- | --- | --- | --- |
| `state.postCareer` | 진로 코드 | string, 없을 수 있음 | 4장의 코드 목록 중 하나. 고르기 전에는 칸이 없다 |
| `state.season.goal` | 이번 시즌 목표 코드 | string, 없을 수 있음 | `hr_25` 등 (`frontend/src/content/goals.ts`) |
| `state.season.goalBonus` | 약속한 인센티브 | 정수(만 원), 없을 수 있음 | 목표를 고를 때 정해진 금액 |
| `state.history[].goal` | 그 시즌 목표 코드 | string, 없을 수 있음 | 결산된 시즌의 목표 |
| `state.history[].goalPaid` | 지급한 인센티브 | 정수(만 원), 없을 수 있음 | 이뤘을 때만 있다. 없으면 미달성(또는 목표 없음) |
| `actions[]` | `{type: "choose_goal", goal}`, `{type: "choose_path", path}` | 객체 | 선택 기록. 같은 시드로 다시 계산하면 위 값이 그대로 나온다 |

### 같은 에필로그를 다시 보여 주는 방법

- 문장은 `seed`와 `postCareer`, 문장 풀(`frontend/src/content/postCareer.ts`)로 프론트가 매번 다시 뽑는다 (`frontend/src/lib/epilogue.ts`).
- 그래서 서버에는 **진로 코드만** 있으면 된다.
- 문장 풀을 고치면 같은 코드라도 문장이 바뀔 수 있다. 바뀌지 않게 하려면 6장의 `epilogue_version`을 함께 둔다.

### snapshot에 들어가는 것

- 현재 `pushCareer`는 세이브 전체를 snapshot으로 올린다.
- 진로 코드와 목표·인센티브 숫자는 세이브의 일부라서, 서버에 아직 없는 커리어를 처음 올릴 때는 snapshot 안에 함께 들어갈 수 있다.
- 서사 본문과 애니메이션은 세이브에 없으므로 snapshot에도 들어가지 않는다.
- 프론트는 이 값들을 **새 API 필드로 따로 보내지 않는다**. "서버에 저장됐다"고 표시하지도 않는다.
  - 진로 화면에는 "지금은 이 브라우저에만 저장돼요. 서버 저장은 준비 중이에요"라고 적혀 있다.

---

## 4. 진로 코드 목록 (제안: 서버 허용값)

| 코드 | 이름 | 카드 표시 |
| --- | --- | --- |
| `youtuber` | 유튜버 | 은퇴 후 유튜버 |
| `entertainer` | 예능인 | 은퇴 후 예능인 |
| `manager` | 감독 | 은퇴 후 감독 |
| `coach` | 프로팀 코치 | 은퇴 후 코치 생활 |
| `youth_coach` | 유소년 코치 | 은퇴 후 유소년 코치 |
| `commentator` | 해설위원 | 은퇴 후 해설위원 |
| `academy` | 야구 아카데미 운영 | 은퇴 후 아카데미 원장 |
| `front_office` | 구단 프런트 | 은퇴 후 구단 프런트 |
| `farmer` | 귀농 | 은퇴 후 귀농 |

---

## 5. 제안: 은퇴 후 진로 저장

### 5.1 칸 (제안)

`careers` 테이블에 두 칸을 더한다.

| 칸 | 타입 | nullable | 기본값 | 허용값 | 용도 |
| --- | --- | --- | --- | --- | --- |
| `post_career` | `VARCHAR(30)` | 예 | `NULL` | 4장 코드 | 은퇴 후 진로. `NULL`이면 아직 안 고름 |
| `post_career_chosen_at` | `TIMESTAMP` (시간대 없음, `retired_at`과 같은 방식) | 예 | `NULL` | — | 고른 시각. 한 번만 쓰는지 확인하는 데도 쓴다 |

선택 칸으로 `epilogue_version`(`VARCHAR(20)`, nullable)을 둘 수 있다. 문장 풀이 바뀌어도 예전 문장을 그대로 보여 줘야 할 때만 필요하다.

### 5.2 API (제안)

**`PUT /api/v1/careers/{career_id}/post-career`**

- 내 계정의 **은퇴한** 커리어에만 쓴다.
- 지금의 `/me/save`는 활성 커리어만 찾아서 쓸 수 없다. 그래서 `career_id`로 지정한다.

요청:

```json
{ "post_career": "youtuber" }
```

응답 200:

```json
{ "career_id": 42, "post_career": "youtuber", "post_career_chosen_at": "2026-11-14T09:30:00" }
```

오류:

| 상태 | 코드 | 경우 |
| --- | --- | --- |
| 404 | `CAREER_NOT_FOUND` | 내 커리어가 아니거나 없음 |
| 409 | `CAREER_NOT_RETIRED` | 아직 은퇴하지 않음 |
| 409 | `POST_CAREER_ALREADY_CHOSEN` | 이미 고름. 같은 값이면 200으로 그대로 돌려줘도 된다(재전송 안전) |
| 422 | `INVALID_POST_CAREER` | 허용값이 아님 |

**조회:** `GET /careers/me/retired`의 `CareerResponse`에 `post_career`(nullable)를 더한다. 새 조회 API는 필요 없다.

```json
[{ "id": 42, "name": "김수비", "status": "retired", "retire_reason": "voluntary", "post_career": "youtuber" }]
```

### 5.3 은퇴 데이터 수정 제한 검토

- **고칠 수 있는 범위:** 은퇴한 커리어의 기록(`career_seasons`, `snapshot`, `retire_reason`, `retired_at`)은 랭킹 근거라서 고치지 않는 것이 맞다. 이 API는 `post_career`와 `post_career_chosen_at` **두 칸만** 쓰게 제한한다.
- **한 번만 쓰기:** `post_career IS NULL`일 때만 쓴다. 같은 값의 재전송은 성공으로 본다.
- **세이브와의 관계:** 진로를 고른 뒤 세이브를 다시 올리고 싶을 수 있다(actions에 `choose_path`가 붙는다). 은퇴 커리어의 `career_saves`를 고칠지는 팀이 정한다(7장). 권장안은 고치지 않고 `post_career` 칸만 믿는 것이다.

---

## 6. 제안: 시즌 목표 인센티브

### 6.1 규칙 (프론트에 구현된 그대로)

- **고르기:** 프로 시즌의 스프링캠프에서 한 번 고른다(`choose_goal` 행동). 고른 뒤에는 바꿀 수 없다.
- **금액:** 고를 때 정해진다. 금액 = 연봉 × 목표별 비율(8~12%)이고, 300만~3억 원 안으로 자른다. 수치는 `frontend/src/content/tuning.ts` `GOAL_INCENTIVE`에 있다.
- **판정:** 정규시즌 기록만 센다(포스트시즌 제외). 판정 시점은 시즌 결산(포스트시즌까지 끝난 뒤) 한 번이다.
- **지급:** 이뤘으면 결산에서 보유 자금에 더하고, 시즌 기록에 `goalPaid`를 남긴다.
  - 결산 계산(`finishSeason`)이 시즌마다 한 번만 돌기 때문에 새로고침해도 다시 지급되지 않는다.
- **집계:** 통산 수입과 은퇴 가치(`frontend/src/lib/careerMoney.ts`)에 포함한다.

### 6.2 칸 (제안)

`career_seasons` 테이블에 더한다.

| 칸 | 타입 | nullable | 기본값 | 허용값 | 용도 |
| --- | --- | --- | --- | --- | --- |
| `goal_code` | `VARCHAR(30)` | 예 | `NULL` | `hr_25`, `hits_160`, `avg_300`, `sb_25`, `wins_12`, `so_150`, `era_300`, `saves_25`, `holds_15`, `era_250` | 고른 목표. `NULL`이면 목표 없음 |
| `goal_bonus` | `INTEGER` (만 원) | 예 | `NULL` | 300~30000 | 약속한 금액 |
| `goal_status` | `VARCHAR(20)` | 아니요 | `'none'` | `none`, `committed`, `achieved`, `missed` | 판정 상태 |
| `goal_paid` | `INTEGER` (만 원) | 아니요 | `0` | 0 또는 `goal_bonus` | 실제로 지급한 금액 |

### 6.3 API (제안)

`POST /seasons/records`의 `SeasonRecordSubmitRequest`에 선택 필드를 더한다. 시즌 결산 기록을 올릴 때 함께 보낸다.

```json
{
  "season_no": 8,
  "year": 2033,
  "age": 25,
  "team_id": 3,
  "level": "first_team",
  "ovr_end": 82,
  "splits": [],
  "awards": [],
  "goal": { "code": "hits_160", "bonus": 2100, "achieved": true }
}
```

### 6.4 중복 지급 방지

- **유일 키:** `(career_id, season_no)`를 유일 키로 둔다. 같은 시즌을 다시 보내면 새 줄을 만들지 않고 같은 값인지 확인한다.
- **지급 상태 변경:** `goal_status`가 `committed`에서 `achieved`나 `missed`로 **한 번만** 바뀐다. 이미 `achieved`면 `goal_paid`를 다시 더하지 않는다.
- **서버가 돈을 직접 들고 있지 않다:** 지금 서버에는 자금 칸이 없어서, 지급은 기록(`goal_paid`)으로만 남는다. 서버가 보유 자금을 관리하게 되면 그때 같은 키로 지급 기록을 둔다.
- **검증(선택):** 서버가 같은 계산을 하려면 시즌 기록과 목표 규칙이 필요하다. 처음에는 프론트 값을 그대로 받고, 9장 기록 검증 작업 때 함께 검증하는 것을 권장한다.

---

## 7. 호환과 마이그레이션 제안

- **DB:** 새 칸은 모두 nullable이거나 기본값이 있다. 기존 줄은 `post_career = NULL`, `goal_status = 'none'`, `goal_paid = 0`이 되므로 데이터를 바꿀 필요가 없다. Alembic 마이그레이션 하나로 칸만 더한다.
- **옛 세이브:**
  - 프론트는 v14 이하 세이브를 v15로 올릴 때 새 칸을 추정해서 채우지 않는다. 진로는 없음, 목표 없음으로 둔다.
  - 서버의 `career_saves.save_version`이 15보다 낮아도 그대로 읽힌다.
- **API 호환:** 새 요청 필드는 모두 선택이라 지금 프론트(새 필드를 보내지 않음)와 함께 써도 깨지지 않는다. 응답의 새 필드는 프론트가 없으면 무시하도록 만든다.

---

## 8. 팀원이 정할 일

1. 은퇴한 커리어에 진로를 저장하는 경로를 고른다: 새 엔드포인트(5.2 제안) 또는 `retirement` 요청에 선택 필드로 함께 받기.
2. 진로를 고른 뒤 은퇴 커리어의 `career_saves`(actions에 `choose_path`가 붙음)를 갱신할지 정한다.
3. 문장 풀 버전(`epilogue_version`)이 필요한지 정한다.
4. 인센티브를 서버가 다시 계산해 검증할지, 프론트 값을 믿을지 정한다.
5. 진로를 커리어 랭킹이나 내 구단 화면에 보여 줄지 정한다(지금 프론트는 커리어 카드에만 보여 준다).

## 9. 구현 확인 목록 (백엔드)

- [ ] `careers.post_career`, `post_career_chosen_at` 칸과 Alembic 마이그레이션
- [ ] `career_seasons.goal_code`, `goal_bonus`, `goal_status`, `goal_paid` 칸과 마이그레이션
- [ ] `(career_id, season_no)` 유일 키 확인 (없으면 추가)
- [ ] 진로 저장 API: 은퇴한 커리어만, 한 번만, 허용값 검사, 같은 값 재전송은 성공
- [ ] `CareerResponse`에 `post_career` 추가
- [ ] `SeasonRecordSubmitRequest`에 `goal` 선택 필드 추가, 중복 제출에서 지급이 두 번 되지 않음
- [ ] 서사 본문·애니메이션 데이터는 저장하지 않음 (코드만)
- [ ] 반영되면 프론트에 알려 주기: 프론트가 위 계약대로 호출을 연결한다(`frontend/src/storage/remote.ts`)

## 10. 추가 규칙 (엔진 0.24.0, 백엔드 미수정)

- 진로 선택 대상은 만 37~40세에 은퇴한 선수다. 프론트는 나이·은퇴 상태를 검사한다. 진로 API 구현 시 서버도 실제 은퇴 나이를 검사해야 한다. 기존 진로 코드와 v15 저장 형식은 유지한다.
- 만 40세 시즌 결산에서 의무 은퇴한다. 오래된 세이브의 40세 초과 기록을 지우거나 나이를 소급 변경하지 않는다. 해당 커리어에는 새 진로·가상 서사를 노출하지 않는다.
- 계약 만료 재계약은 기존 contracts의 re_sign으로 표현하므로 새 필드 제안은 없다.
- 픽셀 장면 시트·자막·서사 본문은 프론트 콘텐츠이며 서버 저장 대상이 아니다.
