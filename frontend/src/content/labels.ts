// 값의 한국어 이름. 저장은 영어 값으로 하고 화면에 보일 때만 이 이름을 쓴다.
import { leagueOf } from "./teams";

import type {
  Attribute,
  BatterArchetype,
  BatterPosition,
  BattingHand,
  ContractType,
  Level,
  Phase,
  PitcherArchetype,
  PitcherPosition,
  PlayerType,
  RetireReason,
  Split,
  StatusKey,
  ThrowingHand,
  PostseasonStage,
} from "@/engine/model/values";

export const PLAYER_TYPE_LABELS: Record<PlayerType, string> = {
  batter: "타자",
  pitcher: "투수",
};

export const POSITION_LABELS: Record<BatterPosition | PitcherPosition, string> = {
  C: "포수",
  "1B": "1루수",
  "2B": "2루수",
  "3B": "3루수",
  SS: "유격수",
  LF: "좌익수",
  CF: "중견수",
  RF: "우익수",
  SP: "선발투수",
  RP: "불펜투수",
};

export const ARCHETYPE_LABELS: Record<BatterArchetype | PitcherArchetype, string> = {
  contact: "컨택형",
  power: "파워형",
  speed: "주루형",
  // GAME_RULES 3.2 표기는 "(수비형)"이다. 이름 확정 전까지 능력치에 맞춰 선구안형으로 둔다 (FE.md 💬G5)
  plate_discipline: "선구안형",
  fastball: "강속구형",
  breaking: "변화구 특화형",
  control: "제구형",
  management: "경기 운영형",
};

// 선수 생성 화면의 아키타입 설명. 주 능력치와 맞춘다 (tuning.ts의 BATTER_FOCUS, PITCHER_FOCUS)
export const ARCHETYPE_HINTS: Record<BatterArchetype | PitcherArchetype, string> = {
  contact: "정확한 타격으로 꾸준히 출루하는 유형",
  power: "큰 타구로 경기를 뒤집는 유형",
  speed: "빠른 발로 흔드는 유형",
  plate_discipline: "공을 골라내며 출루하는 유형",
  fastball: "빠른 공으로 타자를 압도하는 유형",
  breaking: "날카로운 변화구로 헛스윙을 끌어내는 유형",
  control: "정교한 제구로 맞혀 잡는 유형",
  management: "노련한 운영으로 경기를 끌고 가는 유형",
};

export const ATTRIBUTE_LABELS: Record<Attribute, string> = {
  contact: "컨택",
  power: "파워",
  defense: "수비",
  speed: "스피드",
  plate_discipline: "선구안",
  durability: "내구성",
  velocity: "구속",
  control: "제구",
  stuff: "구위",
  breaking_ball: "변화구",
  game_management: "경기 운영",
};

export const STATUS_LABELS: Record<StatusKey, string> = {
  condition: "컨디션",
  morale: "사기",
  popularity: "인기",
  stamina: "체력",
  fatigue: "피로도",
};

export const PHASE_LABELS: Record<Phase, string> = {
  preseason: "스프링캠프",
  first_half: "전반기",
  allstar: "올스타 브레이크",
  second_half: "후반기",
  postseason: "포스트시즌",
  wrap_up: "시즌 결산",
};

export const SPLIT_LABELS: Record<Split, string> = {
  first_half: "전반기",
  second_half: "후반기",
  postseason: "포스트시즌",
};

export const LEVEL_LABELS: Record<Level, string> = {
  first_team: "1군",
  futures: "퓨처스",
};
export function levelLabel(level: Level, teamCode: string): string {
  return level === "futures" && leagueOf(teamCode) === "NPB" ? "2군" : LEVEL_LABELS[level];
}

export const POSTSEASON_STAGE_LABELS: Record<PostseasonStage, string> = {
  wild_card: "와일드카드",
  semi_playoff: "준플레이오프",
  playoff: "플레이오프",
  final: "챔피언 결정전",
  division_series: "디비전시리즈",
  league_series: "챔피언십시리즈",
  world_series: "월드시리즈",
  npb_first: "CS 퍼스트 스테이지",
  npb_final: "CS 파이널 스테이지",
  japan_series: "일본시리즈",
};

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  rookie: "신인 계약",
  re_sign: "재계약",
  fa: "FA",
  trade: "트레이드",
  posting: "해외 진출",
};

export const RETIRE_REASON_LABELS: Record<RetireReason, string> = {
  forced_age: "만 40세 의무 은퇴",
  voluntary: "자진 은퇴",
};

export const THROWING_HAND_LABELS: Record<ThrowingHand, string> = {
  right: "우투",
  left: "좌투",
};

export const BATTING_HAND_LABELS: Record<BattingHand, string> = {
  right: "우타",
  left: "좌타",
  switch: "스위치",
};
