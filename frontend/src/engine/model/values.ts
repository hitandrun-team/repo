// 게임에서 쓰는 값 목록. GAME_RULES v0.3과 ERD의 값을 그대로 옮겼다.
// 값은 영어로 저장하고, 화면에 보일 한국어 이름은 content/labels.ts에 둔다.

export const PLAYER_TYPES = ["batter", "pitcher"] as const;
export type PlayerType = (typeof PLAYER_TYPES)[number];

// GAME_RULES 3.1: 타자는 포지션을 고르고(지명타자 제외), 투수는 선발 또는 불펜으로 시작한다.
export const BATTER_POSITIONS = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"] as const;
export type BatterPosition = (typeof BATTER_POSITIONS)[number];

// ERD의 투수 포지션은 아직 P 하나뿐이다 (FE.md 💬E4). 서버에 저장할 때 변환한다.
export const PITCHER_POSITIONS = ["SP", "RP"] as const;
export type PitcherPosition = (typeof PITCHER_POSITIONS)[number];

export const BATTER_ARCHETYPES = ["contact", "power", "speed", "plate_discipline"] as const;
export type BatterArchetype = (typeof BATTER_ARCHETYPES)[number];

export const PITCHER_ARCHETYPES = ["fastball", "breaking", "control", "management"] as const;
export type PitcherArchetype = (typeof PITCHER_ARCHETYPES)[number];

export const THROWING_HANDS = ["right", "left"] as const;
export type ThrowingHand = (typeof THROWING_HANDS)[number];

export const BATTING_HANDS = ["right", "left", "switch"] as const;
export type BattingHand = (typeof BATTING_HANDS)[number];

// 외형 전용 값. 경기 결과에는 영향을 주지 않는다
export const DELIVERIES = ["overhand", "three_quarter", "sidearm", "underhand"] as const;
export type Delivery = (typeof DELIVERIES)[number];


// 포스트시즌 단계. 한국·대만·이전 일본 시즌, 미국, 새 일본 양대 리그 순서다
export const POSTSEASON_STAGES = ["wild_card", "semi_playoff", "playoff", "final", "division_series", "league_series", "world_series", "npb_first", "npb_final", "japan_series"] as const;
export type PostseasonStage = (typeof POSTSEASON_STAGES)[number];

// 우승을 가리는 마지막 단계인지
export function isFinalStage(stage: PostseasonStage): boolean {
  return stage === "final" || stage === "world_series" || stage === "japan_series";
}

export const POTENTIAL_GRADES = ["S", "A", "B", "C", "D"] as const;
export type PotentialGrade = (typeof POTENTIAL_GRADES)[number];

// GAME_RULES 3.4
export const BATTER_ATTRIBUTES = [
  "contact",
  "power",
  "defense",
  "speed",
  "plate_discipline",
  "durability",
] as const;
export type BatterAttribute = (typeof BATTER_ATTRIBUTES)[number];

export const PITCHER_ATTRIBUTES = [
  "velocity",
  "control",
  "stuff",
  "breaking_ball",
  "game_management",
  "durability",
] as const;
export type PitcherAttribute = (typeof PITCHER_ATTRIBUTES)[number];

export type Attribute = BatterAttribute | PitcherAttribute;

export const STATUS_KEYS = ["condition", "morale", "popularity", "stamina", "fatigue"] as const;
export type StatusKey = (typeof STATUS_KEYS)[number];

// GAME_RULES 2.1의 여섯 단계. 허브(preseason, allstar)에서 사용자가 행동을 고르고,
// 진행 단계(first_half, second_half, postseason)는 엔진이 경기를 돌린다.
export const PHASES = [
  "preseason",
  "first_half",
  "allstar",
  "second_half",
  "postseason",
  "wrap_up",
] as const;
export type Phase = (typeof PHASES)[number];

// 기록 구간 (ERD split, GAME_RULES 7.1). 올스타 브레이크는 기록 구간이 아니다.
export const SPLITS = ["first_half", "second_half", "postseason"] as const;
export type Split = (typeof SPLITS)[number];

export const LEVELS = ["first_team", "futures"] as const;
export type Level = (typeof LEVELS)[number];

export const CAREER_STATUSES = ["active", "retired"] as const;
export type CareerStatus = (typeof CAREER_STATUSES)[number];

export const RETIRE_REASONS = ["forced_age", "voluntary"] as const;
export type RetireReason = (typeof RETIRE_REASONS)[number];

// ERD contracts.type. 지금 엔진은 rookie와 re_sign만 만든다.
export const CONTRACT_TYPES = ["rookie", "re_sign", "fa", "trade", "posting"] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export function isBatterPosition(value: string): value is BatterPosition {
  return (BATTER_POSITIONS as readonly string[]).includes(value);
}

export function isPitcherPosition(value: string): value is PitcherPosition {
  return (PITCHER_POSITIONS as readonly string[]).includes(value);
}

export function isBatterArchetype(value: string): value is BatterArchetype {
  return (BATTER_ARCHETYPES as readonly string[]).includes(value);
}

export function isPitcherArchetype(value: string): value is PitcherArchetype {
  return (PITCHER_ARCHETYPES as readonly string[]).includes(value);
}
