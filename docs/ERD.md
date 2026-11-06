// ──────────────────────────────────────────────
// hit-and-run ERD  (dbdiagram.io DBML)
// ──────────────────────────────────────────────

// ══════════════════════════════════════════════
// 계정
// ══════════════════════════════════════════════

Table users {
id            bigint       [pk, increment]    // 사용자 고유 식별자 (자동 증가)
nickname      varchar(50)  [not null, unique] // 서비스 내 표시 이름, 중복 불가
auth_provider varchar(20)  [not null]         // 로그인 제공자 (google / kakao 등)
auth_subject  varchar(255) [not null]         // 로그인 제공자가 발급한 사용자 ID
created_at    timestamptz  [not null, default: `now()`] // 계정 생성 일시

indexes {
(auth_provider, auth_subject) [unique]      // 같은 제공자에서 동일 subject 중복 방지
}
}

// ══════════════════════════════════════════════
// 선수
// ══════════════════════════════════════════════

Table careers {
id              bigint       [pk, increment]  // 커리어 고유 식별자
user_id         bigint       ref: > [users.id, null]
// 소유 계정. NULL이면 게스트 커리어 (로그인 전환 시 UPDATE로 연결)

// ── 선수 기본 정보 ──
name            varchar(50)  [not null]       // 선수 이름 (사용자 입력)
position        varchar(5)   [not null]
// 포지션. 타자: C 1B 2B 3B SS LF CF RF / 투수: P
// DH는 생성 시 선택 불가 (게임 룰 3.1)

role            varchar(10)  [not null]
// 선수 유형. batter(타자) / pitcher(투수)
// two-way는 현재 미지원

archetype       varchar(30)  [not null]
// 선수 아키타입 (생성 후 변경 불가, 게임 룰 3.2)
// 타자: contact / power / speed / plate_discipline
// 투수: fastball / breaking / control / management

bats            varchar(10)  [not null]       // 타격 방향. left / right / switch
throws          varchar(10)  [not null]       // 투구·송구 방향. left / right
// school          varchar(100)                  // 출신 학교 (무작위 생성, nullable) -> 출신학교도 그냥 팀으로 분류

// ── 잠재력 ──
potential       varchar(5)   [not null]
// 잠재력 등급 (게임 룰 3.3). S / A / B / C / D
// 도달 가능한 최대 OVR 상한에만 영향

status          varchar(20)  [not null]
// 커리어 진행 상태. active(진행 중) / retired(은퇴)

retire_reason   varchar(50)
// 은퇴 사유. forced_age(만 45세 강제) / voluntary(자진 은퇴) 등
// 진행 중이면 NULL

// ── 재현·검증 ──
seed            varchar(255) [not null]
// 난수 시드. 게임 재현 및 서버 검증의 기초 재료

engine_version  varchar(20)  [not null]
// 시뮬레이션 엔진 버전. 버전별 로직 차이를 추적하기 위해 기록

rules_version   varchar(20)  [not null]
// 게임 룰 버전. 룰 변경이 기존 커리어에 소급 적용되지 않도록 추적

// ── 타임스탬프 ──
created_at      timestamptz  [not null, default: `now()`] // 커리어 생성 일시
retired_at      timestamptz  // 은퇴 일시. 진행 중이면 NULL
}

Table career_saves {
career_id      bigint      pk, ref: - [careers.id]
// careers와 1:1. career_id가 PK이자 FK

save_version   int         [not null, default: 1]
// 세이브 포맷 버전. 스냅샷 구조가 바뀔 때 마이그레이션 판단에 사용

actions        jsonb       [not null, default: `'[]'`]
// 커리어 전체 선택 기록 배열. 서버가 시뮬레이션을 재현할 때 입력값으로 사용

snapshot       jsonb       [not null]
// 현재 게임 상태 전체 스냅샷.
// 능력치 6개, 상태값(Condition·Morale·Stamina·Fatigue·Popularity),
// 현재 시즌·페이즈, 보유 자금 등 매 턴 덮어씀

verified_until int
// 서버가 actions를 재계산하여 검증 완료한 마지막 액션 인덱스
// 현재 서버는 재검증 미수행이므로 NULL; 추후 안티치트 기능을 위한 여지

updated_at     timestamptz [not null, default: `now()`] // 마지막 세이브 일시
}

// ══════════════════════════════════════════════
// 시즌·기록
// ══════════════════════════════════════════════

Table career_seasons {
id         bigint      [pk, increment]        // 시즌 행 고유 식별자
career_id  bigint      ref: > [careers.id, not null] // 소속 커리어
season_no  int         [not null]             // 해당 커리어 내 시즌 순번 (1부터 시작)
year       int         [not null]             // 실제 연도 (예: 2031)
age        int         [not null]             // 선수 나이 (해당 시즌 기준)
team_id    bigint      ref: > [teams.id, not null] // 해당 시즌 소속 구단
level      varchar(20) [not null]
// 출전 리그 수준. first_team(1군) / futures(퓨처스)

ovr_end    int         [not null]             // 시즌 종료 시점 OVR

indexes {
(career_id, season_no) [unique]             // 같은 커리어에 동일 시즌 번호 중복 불가
}
}

Table season_batting_stats {
career_season_id bigint      [ref: > career_seasons.id, not null]
// 어느 시즌의 기록인지

split            varchar(20) [not null]
// 기록 구간. first_half(전반기) / second_half(후반기) / postseason(포스트시즌)
// All-Star Break는 별도 구간으로 관리하지 않음 (게임 룰 7.1)

// ── 출전 ──
games   int [not null, default: 0]  // 출전 경기 수
pa      int [not null, default: 0]  // 타석 수 (Plate Appearances)
ab      int [not null, default: 0]  // 타수 (At Bats). pa - bb - hbp - sf 등

// ── 안타 분류 ──
hits    int [not null, default: 0]  // 안타
doubles int [not null, default: 0]  // 2루타
triples int [not null, default: 0]  // 3루타
hr      int [not null, default: 0]  // 홈런

// ── 득점 생산 ──
rbi     int [not null, default: 0]  // 타점 (Runs Batted In)
runs    int [not null, default: 0]  // 득점

// ── 주루 ──
sb      int [not null, default: 0]  // 도루 (Stolen Bases)

// ── 선구안 ──
bb      int [not null, default: 0]  // 볼넷 (Base on Balls)
so      int [not null, default: 0]  // 삼진 (Strikeouts)

// 비율 지표(AVG OBP SLG OPS)는 저장하지 않고 조회 시 계산
// AVG = hits / ab
// OBP = (hits + bb + hbp) / (ab + bb + hbp + sf)
// SLG = (hits + doubles + triples*2 + hr*3) / ab

indexes {
(career_season_id, split) [pk]    // 시즌 ID + 구간으로 행을 유일하게 식별
}
}

Table season_pitching_stats {
career_season_id bigint      [ref: > career_seasons.id, not null]
// 어느 시즌의 기록인지

split            varchar(20) [not null]
// 기록 구간. first_half / second_half / postseason

// ── 출전 ──
games   int [not null, default: 0]  // 등판 경기 수
gs      int [not null, default: 0]  // 선발 등판 수 (Games Started)

// ── 승패세 ──
wins    int [not null, default: 0]  // 승
losses  int [not null, default: 0]  // 패
saves   int [not null, default: 0]  // 세이브
holds   int [not null, default: 0]  // 홀드

// ── 이닝 (아웃 수로 저장) ──
outs    int [not null, default: 0]
// 기록한 아웃 수. 6⅓이닝 = 19아웃.
// 소수점 이닝("6.1") 표기 문제를 피하기 위해 아웃 수로 저장
// 표시 시: outs ÷ 3 = 정수부, outs % 3 = 잔여 아웃

// ── 피안타 ──
hits_allowed int [not null, default: 0]  // 피안타
hr_allowed   int [not null, default: 0]  // 피홈런

// ── 볼넷·삼진 ──
bb_allowed   int [not null, default: 0]  // 볼넷 허용
so           int [not null, default: 0]  // 탈삼진

// ── 실점 ──
runs_allowed int [not null, default: 0]  // 실점 (비자책 포함)

// 비율 지표는 저장하지 않고 조회 시 계산
// ERA  = er * 27 / outs
// WHIP = (hits_allowed + bb_allowed) / (outs / 3)

indexes {
(career_season_id, split) [pk]    // 시즌 ID + 구간으로 행을 유일하게 식별
}
}

// ══════════════════════════════════════════════
// 구단·계약
// ══════════════════════════════════════════════

Table teams {
id            bigint       [pk, increment]    // 구단 고유 식별자
name          varchar(100) [not null]         // 구단 이름
league        varchar(20)  [not null]         // 리그. KBO / NPB / MLB (확장 예정)
// level         varchar(20)  [not null]         // 수준. first_team(1군) / futures(퓨처스) -> 수준은 KBO_1, KBO_2 이런 식으로 표기할 예정
owner_user_id bigint       ref: > [users.id, null]
// 나만의 구단 소유자. NULL이면 기본 가상 구단 (콘텐츠 파일에서 초기 데이터 삽입)

emblem        varchar(255)                    // 구단 엠블럼 이미지 경로 (nullable)
}

Table contracts {
id           bigint      [pk, increment]      // 계약 고유 식별자
career_id    bigint      ref: > [careers.id, not null]  // 해당 선수
team_id      bigint      ref: > [teams.id, not null]    // 계약 구단
start_season int         [not null]           // 계약 시작 시즌 번호 (career_seasons.season_no 기준)
end_season   int         [not null]           // 계약 종료 시즌 번호 (포함)
salary       bigint      [not null]           // 계약 연봉 (단위: 원 또는 게임 내 화폐 단위)
type         varchar(20) [not null]
// 계약 유형. rookie(신인) / re_sign(재계약) / fa(FA) / trade(트레이드) / posting(포스팅)
}

// ══════════════════════════════════════════════
// 수상
// ══════════════════════════════════════════════

Table awards {
id    bigint      [pk, increment]  // 수상 항목 고유 식별자
name  varchar(30) [not null]

// 상 이름 (예: MVP, 신인왕, 골든글러브)
scope varchar(30) [not null]
// 수상 범위. season(정규시즌 상) / postseason(포스트시즌 상) / league(리그 단위)
// 초기 데이터는 콘텐츠 파일에서 삽입
}

Table season_awards {
career_season_id bigint       [ref: > career_seasons.id, not null]
// 어느 시즌에 받은 상인지

award_id         bigint       ref: > [awards.id, not null]
// 어떤 상인지

detail           varchar(100)
// 상 세부 정보. 예: 골든글러브 수상 포지션, 타격왕·홈런왕 등 타이틀 수치

indexes {
(career_season_id, award_id) [pk]  // 한 시즌에 같은 상을 중복 수상 불가
}
}

// ══════════════════════════════════════════════
// 상점
// ══════════════════════════════════════════════

Table items {
id              bigint       [pk, increment]  // 아이템 고유 식별자
name            varchar(100) [not null]       // 아이템 이름
category        varchar(30)  [not null]       // 분류. luxury(사치품) / training(훈련 아이템) 등
price           bigint       [not null]       // 기준 가격 (게임 내 화폐 단위)
effect          jsonb        [not null]
// 아이템 효과 정의. 능력치 증감, 상태값 변화 등 구조는 TBD
// 예: {"contact": +3, "condition": +5}

available_phase varchar(30)  [not null]
// 구매 가능 페이즈. preseason(비시즌·스프링캠프) / allstar(올스타 브레이크)
// 초기 데이터는 콘텐츠 파일에서 삽입
}

Table career_purchases {
id         bigint      [pk, increment]        // 구매 기록 고유 식별자
career_id  bigint      ref: > [careers.id, not null] // 구매한 선수 커리어
item_id    bigint      ref: > [items.id, not null]   // 구매한 아이템
season_no  int         [not null]             // 구매 시점의 시즌 번호 (career_seasons.season_no 기준)
phase      varchar(30) [not null]             // 구매 시점 페이즈 (preseason / allstar)
price_paid bigint      [not null]
// 실제 지불 금액. 할인·이벤트 가격이 items.price와 다를 수 있으므로 별도 기록
}

// ══════════════════════════════════════════════
// 랭킹 (Phase 8 - 구조 미정)
// ══════════════════════════════════════════════

Table ranking_snapshots {
id          bigint      [pk, increment]       // 랭킹 스냅샷 고유 식별자
snapshot_at timestamptz [not null, default: `now()`]
// 랭킹 생성 일시 (킥루식 30분 단위 생성 예정)

data        jsonb       [not null]
// 랭킹 데이터 전체. 랭킹 기준(OVR / 시즌 기록 / 통산 기록) 미정이므로 JSON으로 유연하게 보관
// Phase 8 이후 별도 테이블 분리 또는 칼럼 확정 예정
}