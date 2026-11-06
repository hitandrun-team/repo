# BE.md

상태: 진행 중

# Backend Design Document (BE.md)

- Project: hit-and-run
- Version: 0.1
- Status: Draft
- Backend Framework: FastAPI
- Language: Python

> 이 문서는 hit-and-run 프로젝트의 백엔드 설계 및 구현 기준을 정의한다.
> 
> 
> 아직 확정되지 않은 기술과 정책은 임의로 확정하지 않는다. 각 항목은 다음 기준으로 구분한다.
> 
> - `[확정]`: 현재 프로젝트에서 결정된 내용
> - `[제안]`: 백엔드 설계를 위해 권장하는 내용
> - `[직접 결정]`: 프로젝트 구성원이 검토하고 최종 결정해야 하는 내용
> - `[미확인]`: 추가적인 분석이나 구현 검증이 필요한 내용

---

# 1. Backend Overview

## 1.1. System Purpose

hit-and-run은 사용자가 한 명의 야구 선수를 생성하고, 여러 시즌에 걸쳐 선수의 성장과 프로 선수 생활을 경험하는 커리어 시뮬레이션 게임이다.

백엔드는 사용자의 계정과 커리어 기록을 관리하고, 클라이언트에서 생성한 시즌 기록을 저장하며, 시즌 기록을 기반으로 커리어 누적 통계를 계산한다.

### 핵심 책임

- 사용자 계정 및 인증 관리
- 선수 및 커리어 정보 관리
- 시즌 기록 저장
- 커리어 누적 기록 계산
- 수상 및 은퇴 기록 관리
- 클라이언트 요청 데이터 검증
- 데이터베이스를 통한 영속성 관리
    
    추후 추가적인 개발 기능은 해당 멘션 참고.
    
    [To-Do_BE_Functional_Requirements](https://app.notion.com/p/To-Do_BE_Functional_Requirements-40debd9bbb5d80a6a1d4c59315879526?pvs=21) 
    

## 1.2. System Boundary

### Backend Responsibilities

| 기능 | 설명 |
| --- | --- |
| Authentication | 회원가입, 로그인, 로그아웃 및 사용자 인증 |
| User Management | 사용자 계정 정보 관리 |
| Player Management | 선수 기본 정보 관리 |
| Career Management | 커리어 생성, 조회, 은퇴 상태 관리 |
| Season Management | 시즌별 기록 저장 및 조회 |
| Statistics Management | 시즌 기록 및 커리어 누적 통계 관리 |
| Award Management | 시즌 수상 기록 관리 |
| Data Validation | 클라이언트 요청 데이터의 형식 및 유효성 검증 |

### Frontend Responsibilities

| 기능 | 설명 |
| --- | --- |
| Player Creation | 선수 생성 과정 및 초기 선수 정보 입력 |
| Game Simulation | 시즌 및 경기 시뮬레이션 |
| Match Result Generation | 경기 결과와 선수 경기 기록 생성 |
| Training | 선수 훈련 및 능력치 성장 처리 |
| Event System | 이벤트 발생 및 선택지 처리 |
| Item Usage | 아이템 사용 및 효과 적용 |
| Local Persistence | 게임 진행 중 필요한 데이터의 로컬 저장 |
| UI | 게임 화면 및 사용자 인터랙션 |

### Responsibility Boundary

**[확정]**

- 경기 및 시즌 시뮬레이션은 클라이언트에서 수행한다.
- 서버는 경기 시뮬레이션을 재실행하지 않는다.
- 서버는 제출된 데이터의 형식을 검증한다.
- 서버는 시즌 기록을 저장하고 커리어 누적 기록을 계산한다.
- 게스트 커리어는 서버에 영구 저장하지 않는다.
- 로그인 사용자의 커리어 기록은 은퇴 이후에도 보존한다.

---

# 2. Technology Stack

## 2.1. Confirmed Technologies

| 항목 | 기술 | 상태 |
| --- | --- | --- |
| Programming Language | Python | 확정 |
| Backend Framework | FastAPI | 확정 |
| API Style | REST API | 제안 |
| Data Format | JSON | 제안 |
| Database | 미정 | 직접 결정 |
| ORM | 미정 | 직접 결정 |
| Migration | 미정 | 직접 결정 |
| Authentication | 미정 | 직접 결정 |
| Testing | pytest | 제안 |

## 2.2. Database

**[직접 결정]**

데이터베이스는 사용자, 선수, 커리어, 시즌 기록 등 관계가 있는 데이터를 저장해야 한다.

따라서 관계형 데이터베이스를 사용하는 방향을 권장한다.

### 권장 후보

| DBMS | 특징 |
| --- | --- |
| PostgreSQL | 관계형 데이터 관리 및 복잡한 조회에 적합 |
| MySQL | 널리 사용되는 관계형 데이터베이스 |

**[제안] PostgreSQL**

권장 이유:

- 선수와 커리어, 시즌 기록 사이의 관계를 명확하게 관리할 수 있다.
- 외래 키와 제약 조건을 활용할 수 있다.
- 집계 쿼리를 통해 커리어 통계를 계산할 수 있다.
- FastAPI와 함께 사용하기 적합하다.

### 최종 결정 사항

- DBMS:
- 데이터베이스 버전:
- 개발 환경에서의 실행 방식:

**권장 답안:** PostgreSQL을 사용하고, 개발 환경에서는 Docker Compose로 실행한다.

## 2.3. ORM

**[직접 결정]**

ORM(Object Relational Mapping)은 Python 객체와 관계형 데이터베이스 테이블 사이의 매핑을 담당한다.

### 권장 후보

| ORM | 특징 |
| --- | --- |
| SQLAlchemy | 다양한 데이터베이스 기능과 세밀한 제어 지원 |
| SQLModel | SQLAlchemy와 Pydantic을 기반으로 한 간결한 모델 정의 |

**[제안] SQLAlchemy 2.x**

권장 이유:

- 도메인 모델과 데이터베이스 모델을 명확하게 분리할 수 있다.
- 복잡한 관계 및 조회를 세밀하게 제어할 수 있다.
- FastAPI와 함께 사용하는 사례가 많다.

### 최종 결정 사항

- ORM:
- 동기 또는 비동기 DB 접근 방식:

**권장 답안:** SQLAlchemy 2.x + 비동기 DB 접근을 사용한다.

## 2.4. Migration

**[직접 결정]**

Migration은 데이터베이스 스키마 변경 이력을 관리하는 기능이다.

**[제안] Alembic**

권장 이유:

- SQLAlchemy와 연동할 수 있다.
- 테이블 생성 및 수정 이력을 관리할 수 있다.
- 개발 환경과 배포 환경의 스키마를 일관되게 유지할 수 있다.

권장 조합:

- SQLAlchemy 2.x
- Alembic

## 2.5. Authentication

**[직접 결정]**

로그인 사용자의 커리어 데이터를 계정과 연결하고 보호하기 위한 인증 체계가 필요하다.

권장 후보:

- JWT 기반 인증
- 서버 세션 기반 인증

**[제안] JWT 기반 인증**

다만 JWT를 선택하더라도 Access Token과 Refresh Token의 저장 방식, 만료 정책, 재발급 정책은 별도로 결정해야 한다.

### 최종 결정 사항

- 인증 방식:
- Access Token 만료 시간:
- Refresh Token 사용 여부:
- 비밀번호 해싱 방식:
- 소셜 로그인 지원 여부:

**권장 답안:** 초기 버전은 이메일과 비밀번호를 이용한 일반 회원가입 및 로그인을 먼저 구현하고, 토큰 기반 인증을 적용한다. 소셜 로그인은 이후 확장한다.

---

# 3. System Architecture

## 3.1. Overall Architecture

**[제안]**

클라이언트와 백엔드가 REST API를 통해 통신하는 구조를 사용한다.

```
┌──────────────────────────────┐
│          Frontend            │
│                              │
│  UI / Game Logic             │
│  Season Simulator            │
│  Match Simulator             │
│  Local Persistence           │
└──────────────┬───────────────┘
               │
               │ HTTP / JSON
               ▼
┌──────────────────────────────┐
│          FastAPI             │
│                              │
│  Router                      │
│    ↓                         │
│  Service                     │
│    ↓                         │
│  Repository                  │
│    ↓                         │
│  Database                    │
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│          Database            │
│                              │
│  Users                       │
│  Players                     │
│  Careers                     │
│  Seasons                     │
│  Statistics                  │
│  Awards                      │
└──────────────────────────────┘
```

## 3.2. Application Layer

| 계층 | 책임 |
| --- | --- |
| Router | HTTP 요청 및 응답 처리 |
| Schema | Request / Response 데이터 구조 정의 |
| Service | 비즈니스 로직 처리 |
| Repository | 데이터베이스 접근 |
| Model | 데이터베이스 테이블 및 관계 정의 |
| Core | 설정, 인증, 공통 예외 처리 |
| Dependencies | 인증 및 DB Session 등 공통 의존성 제공 |

각 계층은 다음과 같이 동작한다.

1. Router가 HTTP 요청을 받는다.
2. Schema를 통해 요청 데이터의 형식을 검증한다.
3. Service가 비즈니스 로직을 수행한다.
4. Repository가 데이터베이스에 접근한다.
5. Service가 처리 결과를 반환한다.
6. Router가 HTTP Response를 반환한다.

## 3.3. Dependency Direction

**[제안]**

```
Router
  ↓
Service
  ↓
Repository
  ↓
Model / Database
```

- Router에서 직접 복잡한 비즈니스 로직을 처리하지 않는다.
- Service에서 HTTP 요청 객체에 과도하게 의존하지 않는다.
- Repository는 데이터베이스 접근을 담당한다.
- Schema와 Model은 서로 다른 목적으로 사용한다.

---

# 4. Domain Model

## 4.1. Domain Overview

**[제안]**

백엔드에서 관리할 핵심 도메인은 다음과 같다.

| Domain | 설명 |
| --- | --- |
| User | 사용자 계정 |
| Player | 선수의 기본 정보 |
| Career | 선수의 커리어 |
| Season | 커리어 내 시즌 |
| SeasonRecord | 시즌별 경기 및 선수 기록 |
| Award | 수상 정보 |
| Contract | 선수 계약 및 연봉 |
| Item | 아이템 정보 |
| Purchase | 아이템 구매 기록 |

실제 테이블 분리 여부는 데이터 관계 및 기능 범위를 확정한 뒤 결정한다.

## 4.2. User

사용자 계정 정보를 관리한다.

예상 필드:

| 필드 | 설명 |
| --- | --- |
| id | 사용자 고유 식별자 |
| email | 이메일 |
| password_hash | 비밀번호 해시 |
| nickname | 닉네임 |
| created_at | 계정 생성 시각 |
| updated_at | 계정 수정 시각 |

**[직접 결정]**

- 이메일을 사용자 식별자로 사용할 것인가?
- 닉네임 중복을 허용할 것인가?
- 소셜 로그인 정보를 별도 테이블로 관리할 것인가?

**권장 답안:** 이메일을 로그인 식별자로 사용하고, 닉네임은 별도로 관리한다. 소셜 로그인은 추후 별도 인증 테이블을 추가할 수 있도록 설계한다.

## 4.3. Player

선수의 기본 정보를 관리한다.

예상 필드:

| 필드 | 설명 |
| --- | --- |
| id | 선수 고유 식별자 |
| name | 선수 이름 |
| birth_date 또는 age | 선수 나이 관련 정보 |
| position | 선수 포지션 |
| player_type | Batter / Pitcher |
| archetype | 선수 유형 |
| throwing_hand | 투구 손 |
| batting_hand | 타격 손 |
| school | 출신 학교 |
| potential | 잠재력 등급 |

능력치와 현재 상태를 어떤 구조로 저장할지는 직접 결정해야 한다.

**[제안]** 능력치 필드를 개별 컬럼으로 저장하고, 선수 유형별로 필요한 능력치를 구분한다. 공통 필드와 타자·투수 전용 필드를 구분할 수 있도록 설계한다.

### Player Archetype

타자 유형:

- 컨택형
- 파워형
- 스피드형
- 선구안형

투수 유형 후보:

- 강속구형 투수
- 변화구 특화형 투수
- 제구형 투수
- 경기 운영형 투수

선수 유형은 생성 시 한 번 결정하며 이후 변경할 수 없다.

### Potential

| 등급 | 등장 확률 |
| --- | --- |
| S | 2% |
| A | 15% |
| B~C | 60% |
| D | 23% |

잠재력은 최대 OVR 상한에만 영향을 준다.

등급별 최대 OVR과 B/C 세부 확률은 별도 확정이 필요하다.

## 4.4. Career

선수 한 명의 커리어 전체 진행 정보를 관리한다.

예상 필드:

| 필드 | 설명 |
| --- | --- |
| id | 커리어 고유 식별자 |
| user_id | 소유 사용자 |
| player_id | 선수 식별자 |
| current_season | 현재 시즌 |
| is_retired | 은퇴 여부 |
| started_at | 커리어 시작 시각 |
| retired_at | 은퇴 시각 |
| created_at | 생성 시각 |
| updated_at | 수정 시각 |

**[확정]**

- 로그인 사용자는 하나의 계정으로 하나의 선수 커리어만 운영한다.
- 은퇴 이후에도 커리어 기록을 보존한다.
- 게스트 커리어는 서버에 영구 저장하지 않는다.

**[직접 결정]**

현재 진행 중인 커리어 상태를 서버에 어느 시점에 저장할지 결정해야 한다.

**[확정]** 시즌 종료 시 기록을 제출하고 저장한다. 중간 진행 상태(세이브 데이터)도 서버에 저장하며, `PUT /api/v1/careers/me/save`를 통해 클라이언트가 주도적으로 업로드한다.

## 4.5. Season

커리어에 포함된 시즌 정보를 관리한다.

예상 필드:

| 필드 | 설명 |
| --- | --- |
| id | 시즌 고유 식별자 |
| career_id | 소속 커리어 |
| season_number | 커리어 내 시즌 번호 |
| player_age | 해당 시즌 선수 나이 |
| status | 시즌 진행 상태 |
| started_at | 시즌 시작 시각 |
| completed_at | 시즌 종료 시각 |

시즌 상태 후보:

- `IN_PROGRESS`
- `COMPLETED`

세부 Phase 상태를 서버에서 관리할지 클라이언트에서만 관리할지는 TBD이다.

## 4.6. SeasonRecord

시즌 종료 후 제출되는 기록을 관리한다.

기록은 다음 구간으로 구분한다.

- `REGULAR_FIRST_HALF`
- `REGULAR_SECOND_HALF`
- `POSTSEASON`

올스타 브레이크는 독립적인 경기 기록 구간으로 관리하지 않는다.

타자와 투수의 기록은 서로 다른 구조로 관리하는 것을 권장한다.

### Batting Statistics

예상 기록:

- At Bats
- Hits
- Doubles
- Triples
- Home Runs
- Runs
- Runs Batted In
- Walks
- Strikeouts
- Stolen Bases
- Hit By Pitch
- Sacrifice Flies

### Pitching Statistics

예상 기록:

- Innings Pitched 또는 Outs Recorded
- Wins
- Losses
- Saves
- Earned Runs
- Hits Allowed
- Walks Allowed
- Strikeouts
- Home Runs Allowed

위 세부 항목은 제안이며, 실제 게임 시뮬레이터가 생성하는 기록과 일치하도록 확정해야 한다.

## 4.7. Award

시즌별 수상 기록을 관리한다.

예상 필드:

| 필드 | 설명 |
| --- | --- |
| id | 수상 기록 ID |
| career_id | 수상 선수의 커리어 |
| season_id | 수상 시즌 |
| award_type | 수상 종류 |
| awarded_at | 수상 시각 |

수상 종류와 선정 기준은 TBD이다.

## 4.8. Contract and Economy

연봉 및 계약 정보를 관리한다.

예상 필드:

| 필드 | 설명 |
| --- | --- |
| id | 계약 ID |
| career_id | 커리어 ID |
| season_id | 계약 적용 시즌 |
| salary | 연봉 |
| contract_status | 계약 상태 |

계약 기간, 연봉 협상, 연봉 산정 방식은 TBD이다.

## 4.9. Item and Purchase

아이템과 구매 내역을 관리한다.

예상 엔티티:

- Item: 아이템의 기본 정보
- Purchase: 커리어별 아이템 구매 내역

아이템 종류, 효과, 가격, 사용 기간, 중복 적용 규칙은 TBD이다.

---

# 5. Database Design

## 5.1. Entity Relationship

**[제안] 초기 관계 구조**

```
erDiagram
    USERS ||--o| CAREERS : owns
    CAREERS ||--|| PLAYERS : has
    CAREERS ||--o{ SEASONS : contains
    SEASONS ||--o{ SEASON_BATTING_STATS : has
    SEASONS ||--o{ SEASON_PITCHING_STATS : has
    CAREERS ||--o{ AWARDS : earns
    SEASONS ||--o{ AWARDS : grants
    CAREERS ||--o{ CONTRACTS : signs
    CAREERS ||--o{ PURCHASES : makes
    ITEMS ||--o{ PURCHASES : purchased
```

위 구조는 초기 설계안이다. 실제 관계와 카디널리티는 상세 요구사항에 따라 조정한다.

## 5.2. Table Design

**[직접 결정]**

각 테이블의 다음 항목을 정의해야 한다.

- 테이블 이름
- 컬럼 이름
- 데이터 타입
- PK
- FK
- NOT NULL
- UNIQUE
- DEFAULT
- CHECK Constraint
- INDEX

**권장 답안:** 데이터베이스 설계 문서에서 ERD와 컬럼 정의표를 별도로 관리한다. BE.md에는 핵심 관계와 데이터 관리 원칙을 기록하고, 상세 컬럼은 별도의 DB 설계 문서에 둔다.

## 5.3. Career Statistics

커리어 누적 기록은 시즌 기록을 기반으로 계산한다.

- 원시 기록은 합산한다.
- 비율 기록은 합산하지 않고 원시 기록으로부터 재계산한다.
- 정규 시즌과 포스트시즌 기록은 별도로 누적한다.
- 타자와 투수 기록은 구분한다.

**[제안]** 초기에는 SQL View 또는 Service 계층의 집계 쿼리로 커리어 누적 기록을 계산한다. 데이터 규모와 조회 성능을 확인한 후 물리적으로 누적값을 저장할지 결정한다.

---

# 6. API Specification

## 6.1. API Convention

**[제안]**

- API Prefix: `/api/v1`
- HTTP 기반 REST API
- Request / Response: JSON
- 명사 중심의 Resource URL
- HTTP Method로 작업 구분
- 일관된 오류 응답 구조 사용

예시:

```
GET /api/v1/careers/me
```

## 6.2. Authentication API

| Method | Endpoint | 설명 |
| --- | --- | --- |
| POST | `/api/v1/auth/signup` | 회원가입 |
| POST | `/api/v1/auth/login` | 로그인 |
| POST | `/api/v1/auth/logout` | 로그아웃 |
| POST | `/api/v1/auth/refresh` | 토큰 갱신 |

위 API는 설계 제안이다.

## 6.3. Player API

| Method | Endpoint | 설명 |
| --- | --- | --- |
| POST | `/api/v1/players` | 선수 생성 |
| GET | `/api/v1/players/me` | 내 선수 조회 |
| PATCH | `/api/v1/players/me` | 변경 가능한 선수 정보 수정 |

선수 유형, 잠재력, 초기 능력치 등 생성 시 결정되는 정보는 생성 이후 변경할 수 없도록 처리한다.

선수 이름 등 변경 가능 여부는 TBD이다.

## 6.4. Career API

| Method | Endpoint | 설명 |
| --- | --- | --- |
| POST | `/api/v1/careers` | 커리어 생성 |
| GET | `/api/v1/careers/me` | 내 커리어 조회 |
| GET | `/api/v1/careers/me/statistics` | 커리어 통계 조회 |
| POST | `/api/v1/careers/me/retirement` | 은퇴 처리 |
| PUT | `/api/v1/careers/me/save` | 진행 중인 커리어 세이브 데이터 저장 |

로그인 사용자는 하나의 커리어만 운영할 수 있으므로, 중복 커리어 생성 요청을 처리해야 한다.

## 6.5. Season API

| Method | Endpoint | 설명 |
| --- | --- | --- |
| POST | `/api/v1/seasons/records` | 시즌 기록 제출 |
| GET | `/api/v1/seasons/{season_id}` | 시즌 정보 조회 |
| GET | `/api/v1/seasons/{season_id}/records` | 시즌 기록 조회 |

시즌 기록 제출은 로그인 사용자만 사용할 수 있다.

## 6.6. Award API

| Method | Endpoint | 설명 |
| --- | --- | --- |
| GET | `/api/v1/careers/me/awards` | 내 수상 기록 조회 |
| GET | `/api/v1/seasons/{season_id}/awards` | 시즌 수상 기록 조회 |

수상 기록의 생성 주체와 선정 방식은 TBD이다.

## 6.7. API Request / Response

**[직접 결정]**

각 API의 Request / Response Schema를 정의해야 한다.

특히 시즌 기록 제출 API는 다음 항목이 필요하다.

- 커리어 식별자
- 시즌 식별자 또는 시즌 번호
- 정규 시즌 전반기 기록
- 정규 시즌 후반기 기록
- 포스트시즌 기록
- 타자 또는 투수 기록
- 수상 정보(수상 시스템을 클라이언트에서 생성할 경우)

**[제안]** 서버가 생성하는 식별자와 클라이언트가 생성하는 시뮬레이션 기록을 구분한다. 서버가 관리하는 커리어·시즌 식별자를 클라이언트가 임의로 바꾸지 못하도록 한다.

---

# 7. Authentication & Authorization

## 7.1. Guest User

**[확정]**

- 게스트 사용자는 계정 없이 게임을 시작할 수 있다.
- 게스트 커리어는 클라이언트에 임시 저장한다.
- 게스트 커리어는 서버에 영구 저장하지 않는다.
- 회원가입 또는 로그인을 통해 커리어를 보존하지 않기로 하면 게스트 데이터는 삭제한다.
- 게스트 사용자의 은퇴 기록은 서버에 영구 보존하지 않는다.

## 7.2. Logged-in User

**[확정]**

- 로그인 사용자는 계정당 하나의 커리어만 운영한다.
- 로그인 사용자의 시즌 기록은 서버에 저장한다.
- 은퇴 이후에도 커리어 기록을 보존한다.

## 7.3. Guest-to-Account Migration

**[직접 결정]**

게스트 사용자가 회원가입 또는 로그인을 선택했을 때 기존 게스트 커리어를 계정에 연결하는 절차를 정의해야 한다.

결정해야 할 사항:

- 회원가입 시 게스트 커리어를 자동으로 연결할 것인가?
- 기존 계정으로 로그인할 때도 현재 게스트 커리어를 연결할 수 있는가?
- 이미 해당 계정에 커리어가 있다면 어떻게 처리할 것인가?
- 데이터 이전 도중 실패하면 게스트 데이터는 어떻게 처리할 것인가?

**[제안]**

1. 게스트 커리어를 계정에 연결할지 사용자에게 확인한다.
2. 계정에 기존 커리어가 있는지 확인한다.
3. 기존 커리어가 없다면 게스트 커리어를 계정에 연결한다.
4. 기존 커리어가 있다면 덮어쓰지 않고 별도의 충돌 처리 정책을 적용한다.
5. 데이터 이전이 성공한 뒤 게스트 로컬 데이터를 정리한다.

계정에 이미 커리어가 있는 경우의 최종 정책은 반드시 직접 결정해야 한다.

---

# 8. Career Data Management

## 8.1. Data Ownership

| 데이터 | 관리 주체 |
| --- | --- |
| 경기 시뮬레이션 | Client |
| 시즌 시뮬레이션 | Client |
| 경기 결과 생성 | Client |
| 선수 경기 기록 생성 | Client |
| 시즌 기록 생성 | Client |
| 시즌 기록 영속 저장 | Server |
| 커리어 누적 기록 계산 | Server |
| 로그인 사용자 커리어 보존 | Server |
| 게스트 커리어 임시 보존 | Client |

## 8.2. Season Submission Flow

**[확정]**

```
Client
  │
  │ 1. Season Simulation
  ▼
SeasonSimulator
  │
  │ 2. Generate Season Records
  ▼
Season Record
  │
  │ 3. Submit Records
  ▼
FastAPI
  │
  │ 4. Validate Data Format
  ▼
Database
  │
  │ 5. Save Season Records
  ▼
Career Statistics Calculation
  │
  │ 6. Calculate Career Totals
  ▼
Client
  │
  │ 7. Receive Career Totals
  ▼
Local Persistence
```

## 8.3. Server Validation Policy

**[확정]**

서버는 제출된 데이터의 형식을 검증한다.

검증 대상:

- 필수 필드 존재 여부
- 데이터 타입
- Enum 값
- 숫자 및 문자열 허용 범위
- 요청한 사용자의 커리어 소유 관계
- 제출 대상 시즌의 유효성

서버에서 수행하지 않는 작업:

- 경기 시뮬레이션 재실행
- 난수 재생성
- 경기 결과 재계산
- 경기 결과와 선수 기록 간 일관성의 독립적 검증

단, 서버는 인증 및 권한 검증과 데이터베이스 무결성 유지를 수행해야 한다.

## 8.4. Duplicate Submission

**[직접 결정]**

시즌 기록 제출이 중복으로 발생했을 때의 처리 정책이 필요하다.

선택 가능한 방식:

- 동일 시즌의 첫 제출만 허용
- 동일 시즌 기록을 갱신하는 방식 허용
- 제출 버전을 관리하여 최신 제출을 사용

**[제안]** 초기 버전에서는 완료된 시즌 기록의 중복 제출을 거부한다. 수정이 필요한 경우 별도의 재제출 정책을 적용한다.

## 8.5. Failure and Recovery

**[직접 결정]**

다음 상황에 대한 정책을 정의해야 한다.

- 시즌 기록 제출 중 네트워크 오류
- 서버 저장 중 오류
- 기록 저장 후 응답 전달 실패
- 클라이언트 로컬 저장 실패
- 중복 제출 발생

**[제안]** 시즌 기록 제출은 트랜잭션으로 처리한다. 시즌 기록 저장과 커리어 누적 기록 갱신은 하나의 논리적 작업으로 관리한다.

---

# 9. Validation & Error Handling

## 9.1. Request Validation

FastAPI의 Pydantic Schema를 활용하여 Request 데이터의 형식을 검증한다.

검증 예시:

- 문자열 필드의 길이
- 숫자 필드의 허용 범위
- 필수 필드
- Enum 값
- 날짜 및 식별자 형식

## 9.2. Business Validation

형식 검증과 비즈니스 규칙 검증은 구분한다.

예시:

| 검증 | 분류 |
| --- | --- |
| 필수 필드 누락 | Request Validation |
| 숫자 타입 오류 | Request Validation |
| 허용되지 않은 포지션 | Request Validation |
| 이미 커리어가 존재하는 계정 | Business Validation |
| 다른 사용자의 커리어 접근 | Authorization |
| 이미 완료된 시즌의 중복 제출 | Business Validation |

## 9.3. Error Response

**[제안]**

일관된 오류 응답 구조를 사용한다.

```
{
  "success": false,
  "error": {
    "code": "CAREER_ALREADY_EXISTS",
    "message": "An active career already exists."
  }
}
```

HTTP Status Code는 다음을 기준으로 사용한다.

| Status | 의미 |
| --- | --- |
| 200 | 요청 성공 |
| 201 | 리소스 생성 성공 |
| 204 | 처리 성공, 반환 데이터 없음 |
| 400 | 잘못된 요청 |
| 401 | 인증 실패 |
| 403 | 접근 권한 없음 |
| 404 | 리소스 없음 |
| 409 | 데이터 충돌 |
| 422 | 요청 데이터 검증 실패 |
| 500 | 서버 내부 오류 |

---

# 10. Backend Project Structure

## 10.1. Directory Structure

**[제안]**

```
backend/
├── app/
│   ├── main.py
│   │
│   ├── api/
│   │   ├── dependencies.py
│   │   └── v1/
│   │       ├── router.py
│   │       ├── auth.py
│   │       ├── users.py
│   │       ├── players.py
│   │       ├── careers.py
│   │       ├── seasons.py
│   │       └── awards.py
│   │
│   ├── core/
│   │   ├── config.py
│   │   ├── security.py
│   │   └── exceptions.py
│   │
│   ├── models/
│   │   ├── user.py
│   │   ├── player.py
│   │   ├── career.py
│   │   ├── season.py
│   │   ├── statistics.py
│   │   └── award.py
│   │
│   ├── schemas/
│   │   ├── auth.py
│   │   ├── user.py
│   │   ├── player.py
│   │   ├── career.py
│   │   ├── season.py
│   │   └── statistics.py
│   │
│   ├── services/
│   │   ├── auth_service.py
│   │   ├── player_service.py
│   │   ├── career_service.py
│   │   ├── season_service.py
│   │   └── statistics_service.py
│   │
│   ├── repositories/
│   │   ├── user_repository.py
│   │   ├── player_repository.py
│   │   ├── career_repository.py
│   │   ├── season_repository.py
│   │   └── statistics_repository.py
│   │
│   └── db/
│       ├── session.py
│       └── base.py
│
├── alembic/
├── tests/
│   ├── api/
│   ├── services/
│   └── repositories/
│
├── .env.example
├── .gitignore
├── alembic.ini
├── pyproject.toml
└── README.md
```

DBMS와 ORM을 확정한 뒤 세부 구조를 조정한다.

## 10.2. Module Responsibilities

| 모듈 | 책임 |
| --- | --- |
| api | HTTP Endpoint 정의 |
| core | 환경 설정, 보안, 공통 예외 |
| models | DB Entity 정의 |
| schemas | Request / Response 정의 |
| services | 비즈니스 로직 |
| repositories | DB 조회 및 저장 |
| db | DB 연결 및 Session 관리 |
| tests | 각 계층 테스트 |

---

# 11. Deployment & Environment

## 11.1. Environment Variables

**[제안]**

환경 변수로 관리할 항목:

```
APP_ENV=development
APP_NAME=hit-and-run-api

DATABASE_URL=

SECRET_KEY=
ACCESS_TOKEN_EXPIRE_MINUTES=
REFRESH_TOKEN_EXPIRE_DAYS=
```

실제 비밀키와 DB 접속 정보는 Git에 커밋하지 않는다.

## 11.2. Development Environment

**[직접 결정]**

개발 환경에서 다음 항목을 결정해야 한다.

- Python 버전
- 패키지 및 의존성 관리 도구
- Docker 사용 여부
- PostgreSQL 실행 방식
- 개발 및 테스트 환경 분리 여부

**[제안]**

- Python 3.12 이상
- `pyproject.toml` 기반 의존성 관리
- Docker Compose를 통한 DB 실행
- pytest를 통한 테스트

## 11.3. Deployment

**[직접 결정]**

- 배포 플랫폼
- 운영 서버 구성
- 도메인 및 HTTPS
- DB 백업 정책
- 로그 및 모니터링
- 배포 자동화 방식

초기 개발 단계에서는 배포 환경을 확정하지 않아도 된다.

---

# 12. Reference Analysis: Offside

이 영역은 기존 Offside 서비스에서 관찰한 내용을 정리하기 위한 참고 자료다.

Offside에서 확인된 기술이나 API가 hit-and-run에도 동일하게 적용된다는 의미는 아니다.

## 12.1. Observed Frontend / API Information

- API Base URL: `https://api.offside-lab.com`
- Frontend: Svelte 5 / SvelteKit
- API Client: 번들 내부에서 확인
- HTTP Credentials: `include`
- HTTP Timeout: 15초
- Idempotency-Key: 일부 Write 요청에서 기본 생성
- Cache: GET 요청 중심의 LRU 캐시
- Session Refresh: `PROFILE_REQUIRED` 발생 시 갱신 후 재시도

## 12.2. Observed Persistence

- `ft_save` 키를 통한 LocalStorage 저장 확인
- `ft_phase_report` 키를 통한 Phase Report 저장 확인
- `uploadSeason` 호출 흔적 확인
- 실제 서버 업로드 Payload와 동기화 방식은 미확인

따라서 커리어 데이터가 전부 로컬에만 저장된다고 단정할 수 없다.

## 12.3. Unknown Backend Information

- Backend Framework
- Backend Language
- Database
- ORM
- 실제 DB Schema
- 서버 내부 Domain Model
- 인증 및 세션의 서버 측 구현
- API 전체 Request / Response Schema
- 커리어 업로드 및 동기화 정책
- 서버 측 게임 로직

이 항목은 추가로 확인되지 않는 한 추정하여 확정하지 않는다.

---

# 13. Implementation Roadmap

**[제안] 구현 순서**

## Phase 1. Backend Foundation

- FastAPI 프로젝트 초기화
- 설정 및 환경 변수 관리
- DBMS 결정 및 연결
- ORM 설정
- Migration 구성
- 공통 예외 처리

## Phase 2. Authentication

- 회원가입
- 로그인
- 로그아웃
- 인증 및 권한 관리
- 사용자별 커리어 접근 제한

## Phase 3. Player & Career

- 선수 생성
- 선수 정보 저장
- 커리어 생성
- 커리어 조회
- 은퇴 처리

## Phase 4. Season Records

- 시즌 기록 Request Schema
- 시즌 기록 형식 검증
- 시즌 기록 저장
- 중복 제출 처리
- 시즌 기록 조회

## Phase 5. Career Statistics

- 시즌 기록 집계
- 타자 커리어 통계
- 투수 커리어 통계
- 정규 시즌 / 포스트시즌 분리
- 커리어 누적 기록 반환

## Phase 6. Awards & Economy

- 수상 기록
- 연봉 및 계약
- 아이템 및 구매 기록

## Phase 7. Testing & Deployment

- API 테스트
- Service 테스트
- DB 통합 테스트
- 오류 및 예외 상황 테스트
- 배포 환경 구성

---

# 14. Decisions Required

이 문서에서 최종 확정해야 하는 항목을 정리한다.

| 항목 | 현재 상태 | 권장 방향 |
| --- | --- | --- |
| Backend Language | 확정 | Python |
| Backend Framework | 확정 | FastAPI |
| API Style | 제안 | REST API |
| DBMS | 직접 결정 | PostgreSQL |
| ORM | 직접 결정 | SQLAlchemy 2.x |
| Migration | 제안 | Alembic |
| DB 접근 방식 | 직접 결정 | 비동기 |
| Authentication | 직접 결정 | JWT |
| Password Hashing | 직접 결정 | 검증된 Password Hashing 라이브러리 |
| Dependency Management | 확정 | requirements.txt |
| Container | 확정 | Docker Compose |
| Deployment | 직접 결정 | 초기 구현 이후 결정 |
| Season Submission | 확정 | 시즌 종료 시 제출 |
| Server Validation | 확정 | 데이터 형식 검증 중심 |
| Duplicate Submission | 직접 결정 | 완료된 시즌 중복 제출 거부 |
| Guest Migration | 일부 확정 | 계정 연결 정책 추가 결정 |

---

# 15. Open Questions

다음 질문은 BE.md를 실제 구현 수준으로 확정하기 위해 직접 결정해야 한다.

## 15.1. Database

- PostgreSQL과 MySQL 중 어떤 DBMS를 사용할 것인가?
- SQLAlchemy를 사용할 것인가?
- 동기 또는 비동기 DB 접근 중 무엇을 선택할 것인가?
- Docker Compose를 개발 환경에 사용할 것인가?

## 15.2. Authentication

- JWT와 서버 세션 중 어떤 인증 방식을 사용할 것인가?
- Access Token과 Refresh Token을 모두 사용할 것인가?
- 소셜 로그인을 초기 버전에 포함할 것인가?

## 15.3. Career Persistence

- ~~로그인 사용자의 진행 중인 커리어 상태도 서버에 저장할 것인가?~~ → **확정: 저장한다. `PUT /api/v1/careers/me/save` 참고.**
- ~~시즌 종료 시점에만 저장할 것인가?~~ → **확정: 시즌 기록 제출과 별개로 세이브 데이터를 서버에 업로드한다.**
- 게스트 커리어를 기존 계정에 연결할 때 이미 커리어가 존재하면 어떻게 할 것인가?

## 15.4. Season Records

- 시즌 기록을 한 번 제출하면 수정할 수 없도록 할 것인가?
- 재제출을 허용한다면 어떤 기준으로 기존 기록을 대체할 것인가?
- 서버가 계산한 커리어 누적 기록을 DB에 물리적으로 저장할 것인가, 조회 시 계산할 것인가?

## 15.5. Domain Scope

- 연봉 및 계약 시스템을 초기 버전에 포함할 것인가?
- 아이템 구매 기록을 서버에서 관리할 것인가?
- 수상 기록을 클라이언트가 생성해 제출할 것인가, 서버가 계산할 것인가?

---

# 16. Core Design Principles

1. **Separation of Responsibilities**: 클라이언트와 백엔드의 책임을 명확하게 분리한다.
2. **Client-side Simulation**: 경기 및 시즌 시뮬레이션은 클라이언트에서 수행한다.
3. **Server-side Persistence**: 로그인 사용자의 커리어 기록은 서버에 저장한다.
4. **Server-side Career Aggregation**: 커리어 누적 통계는 서버가 시즌 기록을 기반으로 계산한다.
5. **Format Validation**: 서버는 제출 데이터의 형식과 기본적인 권한·요청 유효성을 검증한다.
6. **Single Career per Account**: 하나의 계정은 하나의 선수 커리어만 운영한다.
7. **Guest Accessibility**: 계정 없이도 게임을 시작할 수 있다.
8. **Persistent Retirement Records**: 로그인 사용자의 은퇴 기록은 보존한다.
9. **Domain Separation**: 사용자, 선수, 커리어, 시즌, 기록의 책임을 구분한다.
10. **Incremental Development**: 초기 구현에 필요하지 않은 기능은 추후 확장할 수 있도록 설계한다.

---

# 17. Document Status

| 구분 | 상태 |
| --- | --- |
| Backend Language / Framework | 확정 |
| Backend Responsibilities | 확정 |
| Client / Server Boundary | 확정 |
| Guest / Logged-in Policy | 확정 |
| Season Record Submission Policy | 확정 |
| Domain Model | 초안 |
| Database Design | 결정 필요 |
| API Specification | 초안 |
| Authentication | 결정 필요 |
| Deployment | 결정 필요 |

본 문서는 초기 백엔드 설계 초안이며, DBMS·인증·세부 API·데이터 스키마를 확정한 뒤 구현 기준 문서로 발전시킨다.