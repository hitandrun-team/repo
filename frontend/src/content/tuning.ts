// 임시 수치 모음. GAME_RULES에서 아직 TBD인 값들이다.
// 기획이 정해지면 코드는 그대로 두고 여기 숫자만 바꾼다.

import type {
  BatterArchetype,
  BatterAttribute,
  Level,
  PitcherArchetype,
  PitcherAttribute,
  PotentialGrade,
} from "@/engine/model/values";
import type { Status } from "@/engine/model/types";

// GAME_RULES 3.3. S·A·D 확률은 확정, B와 C를 30%씩 나눈 건 임시
export const POTENTIAL_WEIGHTS: Record<PotentialGrade, number> = {
  S: 2,
  A: 15,
  B: 30,
  C: 30,
  D: 23,
};

// 등급별 최대 OVR 범위. GAME_RULES 3.3 표를 따르되 B·C 경계와 D 하한은 임시
export const POTENTIAL_CAP_RANGE: Record<PotentialGrade, [number, number]> = {
  S: [95, 99],
  A: [90, 96],
  B: [88, 93],
  C: [85, 90],
  D: [75, 85],
};

// 아키타입별 [주 능력치, 보조 능력치]. GAME_RULES 3.2 표 기준 (최종 정의는 12.1 TBD)
export const BATTER_FOCUS: Record<BatterArchetype, [BatterAttribute, BatterAttribute]> = {
  contact: ["contact", "plate_discipline"],
  power: ["power", "plate_discipline"],
  speed: ["speed", "contact"],
  plate_discipline: ["plate_discipline", "speed"],
};

export const PITCHER_FOCUS: Record<PitcherArchetype, [PitcherAttribute, PitcherAttribute]> = {
  fastball: ["velocity", "stuff"],
  breaking: ["breaking_ball", "control"],
  control: ["control", "stuff"],
  management: ["game_management", "stuff"],
};

export const ATTRIBUTE = {
  min: 20,
  max: 99,
  initial: 40,
  primaryBonus: 12,
  secondaryBonus: 7,
  // 초기 능력치에 더하는 무작위 폭 (±)
  initialNoise: 2,
};

// OVR = 능력치 가중 평균. 포지션별 가중치는 GAME_RULES 12.1 TBD
export const BATTER_OVR_WEIGHTS: Record<BatterAttribute, number> = {
  contact: 0.24,
  power: 0.2,
  defense: 0.2,
  speed: 0.13,
  plate_discipline: 0.18,
  durability: 0.05,
};

export const PITCHER_OVR_WEIGHTS: Record<PitcherAttribute, number> = {
  velocity: 0.2,
  control: 0.2,
  stuff: 0.24,
  breaking_ball: 0.18,
  game_management: 0.13,
  durability: 0.05,
};

// GAME_RULES 3.5: 선수 OVR을 고정된 League OVR과 비교한다
export const LEAGUE_OVR: Record<Level, number> = {
  first_team: 62,
  futures: 50,
};

// 시즌을 시작할 때 이 OVR 이상이면 1군. 소속 이동은 시즌 사이에만 일어난다 (FE.md 💬E5 (나))
export const FIRST_TEAM_OVR = 55;

export const INITIAL_STATUS: Status = {
  condition: 70,
  morale: 60,
  popularity: 10,
  stamina: 100,
  fatigue: 0,
};

// GAME_RULES 4.1~4.2. 훈련 횟수와 성장량은 12.2 TBD (진행 단계 중 훈련은 💬G4)
export const TRAINING = {
  perHub: 2,
  specialAtAllstar: 1,
  gain: 2,
  specialGain: 4,
  primaryEfficiency: 1.5,
  secondaryEfficiency: 1.25,
  fatigue: 6,
};

// 나이에 따른 자연 성장과 노쇠
export const AGING = {
  growthUntil: 26,
  growthPerSeason: 3, // 무작위 능력치 몇 개가 1씩 오르는지
  declineFrom: 32,
  declinePerYear: 0.6, // (나이 - 31) × 이 값만큼 모든 능력치가 떨어진다
  refusalDeclineBonus: 0.5, // 은퇴 권고를 거절할 때마다 노쇠 폭 증가 (GAME_RULES 2.4)
  refusalMoraleBonus: 15, // 처음 거절하면 사기 상승 (GAME_RULES 2.4)
};

// GAME_RULES 3.6: 피로가 높으면 부상 확률이 오르고, 내구성이 높으면 내려간다.
// 경기에 나갈 때마다 확률을 굴려서, 걸리면 정해진 경기 수만큼 결장한다.
// 시뮬레이션으로 맞춘 목표: 훈련을 쉬면 3~4시즌에 한 번, 다 쓰면 거의 매 시즌 한 번 다친다.
export const INJURY = {
  // 피로 referenceFatigue, 내구성 referenceDurability인 타자의 경기당 부상 확률
  baseChance: 0.007,
  referenceFatigue: 30,
  referenceDurability: 50,
  // 피로가 이만큼 오르면 확률이 2배가 된다
  fatigueDoubling: 8,
  // 내구성이 이만큼 오르면 확률이 절반이 된다
  durabilityHalving: 40,
  maxChance: 0.15,
  // 한 번 나갈 때의 부담. 선발은 등판이 적은 대신 한 경기의 부담이 크다
  roleMultiplier: { batter: 1, starter: 3.5, reliever: 1.5 },
  severityWeights: { minor: 60, moderate: 30, major: 10 },
  games: {
    minor: [3, 8],
    moderate: [10, 25],
    major: [30, 60],
  },
} as const;

// GAME_RULES 9. 단위는 만원 (임시, FE.md 💬E14)
export const ECONOMY = {
  startYear: 2026,
  startMoney: 0, // 첫 시즌 시작 자금은 12.2 TBD
  minSalary: 3000,
  salaryPerOvrAboveBase: 600,
  salaryBaseOvr: 50,
};

// 포스트시즌 진출: 팀 승률이 이 값 이상이면 진출 (임시 규칙, FE.md 💬G6)
export const POSTSEASON = {
  minWinPct: 0.5,
  games: 5,
};

// 경기 시뮬레이션의 리그 평균 비율 (타석당). 능력치가 League OVR보다 높을수록 유리하게 조정된다
export const SIM = {
  rates: {
    bb: 0.085,
    so: 0.19,
    hr: 0.025,
    triple: 0.004,
    double: 0.045,
    single: 0.165,
  },
  // 능력치가 League OVR보다 이만큼 높으면 해당 결과가 2배(나쁜 결과는 절반)가 된다. 클수록 완만하다.
  // 평균 선수 타율 약 .260, 능력치 95 안팎의 스타 약 .350이 나오도록 맞췄다.
  batterScales: {
    bb: 45,
    so: 50,
    soByDiscipline: 120,
    hr: 26,
    triple: 30,
    double: 60,
    single: 100,
    singleBySpeed: 200,
  },
  pitcherScales: {
    kByStuff: 70,
    kByVelocity: 90,
    bb: 45,
    hrByStuff: 26,
    hrByManagement: 80,
    hitsByBreaking: 70,
    hitsByStuff: 100,
  },
  runsPerGame: 4.5,
  // 리그 평균 타자의 경기당 타점 (측정값). 동료 득점 = runsPerGame - 이 값이라서,
  // 평균 타자의 팀 득점이 실점과 같아져 승률이 5할이 된다. 타격 공식을 바꾸면 다시 측정한다.
  averageBatterRbi: 0.48,
  // 선발투수 등판 간격과 기본 이닝(아웃 수)
  rotationSize: 5,
  starterBaseOuts: 16,
  starterMaxRuns: 6,
  // 불펜투수 등판 확률과 마무리 기준
  relieverAppearance: 0.42,
  closerOvrMargin: 8,
  // 경기마다 쌓이는 피로와 회복. 타자는 매일 나오므로 회복보다 조금만 크게 둔다.
  // 훈련을 다 쓰면 시즌 막판에 경기력 저하 기준을 넘고, 안 쓰면 넘지 않는다.
  fatiguePerGame: { batter: 1.8, starter: 9, reliever: 4 },
  recoveryPerGame: 1.5,
  allstarRecovery: 25,
};
