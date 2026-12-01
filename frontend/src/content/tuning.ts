// 임시 수치 모음. GAME_RULES에서 아직 TBD인 값들이다.
// 기획이 정해지면 코드는 그대로 두고 여기 숫자만 바꾼다.

import type {
  BatterArchetype,
  BatterAttribute,
  Level,
  PitcherArchetype,
  PitcherAttribute,
  PostseasonStage,
  PotentialGrade,
} from "@/engine/model/values";
import type { Status } from "@/engine/model/types";
import type { LeagueCode } from "./teams";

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
  // 내구성은 훈련으로 잘 안 변해서 높게 시작하고 나이가 들수록 줄어든다
  initialDurability: 80,
  durabilityNoise: 5,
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
export const FIRST_TEAM_OVR = 60;

// 리그 수준 (임시, GAME_RULES 12.6 TBD). 해외로 갈수록 상대가 강하고 연봉이 크다. 대만은 한국보다 조금 낮다.
// ovrBonus는 League OVR과 1군 기준에 더하는 값, offerOvr는 이 리그에서 제안이 오는 OVR, next는 옮겨 갈 수 있는 윗 리그다.
// teamOvr는 화면에 보여 주는 구단 평균 OVR의 기준값이다. 경기 계산에는 쓰지 않고, 리그 수준 차이가 한눈에 보이게 벌려 두었다
type LeagueRule = { ovrBonus: number; salaryRate: number; offerOvr: number; next: LeagueCode[]; teamOvr: number };
export const LEAGUE_RULES: Record<LeagueCode, LeagueRule> = {
  KBO: { ovrBonus: 0, salaryRate: 1, offerOvr: 0, next: ["NPB", "MLB"], teamOvr: 64 },
  CPBL: { ovrBonus: -4, salaryRate: 0.6, offerOvr: 0, next: ["KBO", "NPB"], teamOvr: 55 },
  NPB: { ovrBonus: 5, salaryRate: 2.5, offerOvr: 76, next: ["MLB"], teamOvr: 72 },
  MLB: { ovrBonus: 10, salaryRate: 6, offerOvr: 83, next: [], teamOvr: 81 },
};

export function leagueOvr(league: LeagueCode, level: Level): number {
  return LEAGUE_OVR[level] + LEAGUE_RULES[league].ovrBonus;
}

// 이적 규칙 (임시, GAME_RULES 12.6 TBD). 시즌 결산마다 제안이 올 수 있고, 계약 기간이 남아 있어도 된다
export const TRANSFER = {
  renewalYears: 1,
  // 국내에서 이만큼 뛰면 제안을 받을 수 있다. 그 전에는 그 시즌에 상을 받아야 한다
  minSeasons: 5,
  // 이 나이가 넘으면 해외 제안이 오지 않는다
  maxAge: 34,
  baseChance: 0.25,
  // 이번 시즌에 받은 상 하나마다 더해지는 확률
  awardChance: 0.25,
  // 상을 받은 시즌에는 그만큼 OVR 기준을 낮춰 준다 (상 3개까지)
  awardOvrBonus: 2,
  // 같은 리그 구단의 제안 확률. 해외 제안과 따로 뽑는다
  sameLeagueChance: 0.1,
  sameLeagueAwardChance: 0.2,
  // 가을야구에 못 나간 팀의 주축은 다른 구단들이 노린다. 해외·같은 리그 제안 확률에 더하고,
  // 국내에서도 weakTeamMinSeasons만 뛰면 제안이 온다
  weakTeamChance: 0.15,
  weakTeamMinSeasons: 3,
  // 팀 성적과 상관없이 내 기록이 좋은 시즌(팀의 주축)에는 같은 리그 구단이 노린다 (💬G30).
  // 리그 배율(AWARD_LEAGUE_SCALE)로 고친 기준: 타자 OPS·타석, 선발 평균자책점·이닝, 불펜 평균자책점·이닝
  standoutOps: 0.85,
  standoutMinPa: 400,
  standoutStarterEra: 3.3,
  standoutStarterOuts: 450,
  standoutRelieverEra: 2.8,
  standoutRelieverOuts: 150,
  // 주축 시즌이면 국내에서도 이만큼만 뛰면 제안을 받을 수 있고, 같은 리그 제안 확률에 이만큼 더한다
  standoutMinSeasons: 3,
  standoutSameLeagueChance: 0.35,
  // 타이틀을 놓쳤어도 어림 순위가 이 안이면(💬G29) 경쟁 하나마다 해외·같은 리그 제안 확률에 더한다 (3개까지)
  nearTitleRank: 3,
  nearTitleChance: 0.06,
  // 해외 계약이 끝났는데 제안이 없으면 OVR이 맞는 한국·일본 구단이 제안한다
  fallbackOffers: 2,
  fallbackMaxYears: 3,
  maxChance: 0.9,
  // 최종 제안은 이만큼까지. 여러 리그에서 후보가 나오면 리그마다 하나씩 먼저 고른다
  maxOffers: 3,
  // 아래 리그 영입 (💬G35). 아래 리그에서 1군 기준을 넘으면 리그마다 lowerChance(+상·아까운 타이틀·약팀 보너스)로 제안이 온다.
  // 그중 starShare(+ 전력 우위 1 OVR마다 starShareByEdge)는 "핵심 선수 특별 영입"이다
  lowerChance: 0.2,
  lowerAwardChance: 0.1,
  starShare: 0.4,
  starShareByEdge: 0.01,
  // 특별 영입 연봉 = max(지금 연봉, 시장가치) × 프리미엄. 시장가치는 지금 리그 1군에서 이 OVR이 받는 기준 연봉이다.
  // 프리미엄(%) = 영입 의지 starMinPremium~starMaxPremium + 전력 우위 1 OVR마다 starPremiumPerOvr(최대 starMaxEdgePremium)
  //   + 부자 구단 richPremium + 약팀(전력 rating < 0) weakTeamPremium.
  // 상한은 시장가치 × starCap이라 지금 연봉이 아무리 높아도 이적할 때마다 계속 불어나지 않는다
  starMinPremium: 105,
  starMaxPremium: 125,
  starPremiumPerOvr: 1,
  starMaxEdgePremium: 20,
  richPremium: 15,
  weakTeamPremium: 5,
  starCap: 1.6,
  // 자금력이 큰 구단. 전력(rating)과 따로 본다
  richTeams: ["seoul_twins", "daegu_lions", "incheon_landers", "taichung_brothers", "tokyo_giants", "fukuoka_hawks", "osaka_tigers"],
  minYears: 2,
  maxYears: 4,
  // 해외에서 이 나이가 되거나 2군으로 내려가면 출신 국가 리그의 제안이 온다
  returnAge: 36,
  returnChance: 0.5,
  // 퓨처스 선수에게 국내 구단이 기회를 주는 제안. 이만큼 뛴 뒤부터 온다
  futuresMinSeasons: 2,
  futuresChance: 0.2,
  // 퓨처스에서 뛰어난 시즌을 보낸 선수에게는 나이·OVR과 상관없이 1군 자리를 보장하는 제안이 온다 (FE.md 💬G23).
  // 퓨처스 상을 받았거나, 타자는 OPS·타석, 투수는 평균자책점·이닝이 기준을 넘으면 뛰어난 시즌이다
  callUpChance: 0.75,
  callUpMinOps: 0.9,
  callUpMinPa: 250,
  callUpMaxEra: 2.5,
  callUpMinOuts: 90,
  // 한국에서 이 나이가 넘었는데 퓨처스에 있거나 1군 기준을 겨우 넘는 선수, 또는 나이와 상관없이
  // 퓨처스에 taiwanStuckSeasons 시즌 연속 머문 선수에게 대만 구단이 주전 자리를 제안한다
  taiwanAge: 30,
  taiwanOvrMargin: 4,
  taiwanStuckSeasons: 2,
  taiwanChance: 0.5,
  returnOffers: 2,
  returnYears: 2,
  // 리그 기준 연봉에 곱하는 범위 (퍼센트)
  minSalaryPercent: 90,
  maxSalaryPercent: 130,
};

// 고3 시즌 (content/highSchool.ts). 상대 수준은 퓨처스보다 낮다
export const HIGH_SCHOOL = {
  // 고교 무대의 상대 수준. 프로 지명을 받을 선수는 고교에서 3할 타자, 2~3점대 투수가 되도록 낮게 잡았다
  leagueOvr: 30,
  // 라운드별 우리 학교의 전력 우위 (32강 → 결승). 앞 라운드 상대일수록 약하다
  roundEdge: [0.12, 0.08, 0.04, 0, 0],
  // 선발 투수는 32강·8강·결승에 선발로 나가고, 나머지 경기는 starterReliefChance로 구원 등판한다.
  // 구원 투수는 경기마다 reliefChance로 나온다
  reliefChance: 0.6,
  starterReliefChance: 0.3,
  // 대회 개인상 기준
  awards: {
    battingMinAb: 10,
    battingAvg: 0.45,
    homeRuns: 2,
    pitchingMinOuts: 9,
    pitchingEra: 1.0,
    mvpOps: 1.0,
    mvpMinOuts: 12,
    mvpEra: 2.5,
  },
  // 개인상 하나마다 오르는 인기
  awardPopularity: 3,
};

// 신인 드래프트. 지명 점수 = OVR + 우승·개인상·대회 승리 보너스 + 잠재력(스카우트가 보는 성장 가능성) + 무작위.
// 점수가 topScore면 전체 1순위이고, 점수가 1 낮을 때마다 picksPerPoint순위씩 밀린다
export const DRAFT = {
  rounds: 11,
  titleBonus: 2.5,
  awardBonus: 1.2,
  winBonus: 0.4,
  // 최대 OVR이 potentialBase보다 1 높을 때마다 더하는 점수
  potentialWeight: 0.4,
  potentialBase: 88,
  noise: 2,
  topScore: 57.5,
  picksPerPoint: 6,
  // 1순위 언저리를 얼마나 완만하게 줄일지. 클수록 1순위가 드물다
  topCurve: 1.5,
  // 이 순위 안에 뽑히면 OVR과 상관없이 첫 시즌을 1군에서 시작한다
  firstTeamPicks: 10,
  // 지명 순위별 계약금 (만 원). upTo순위까지 이 금액이다
  bonus: [
    { upTo: 1, amount: 50_000 },
    { upTo: 3, amount: 35_000 },
    { upTo: 10, amount: 20_000 },
    { upTo: 20, amount: 10_000 },
    { upTo: 30, amount: 7_000 },
    { upTo: 50, amount: 5_000 },
    { upTo: 110, amount: 3_000 },
  ],
};

export const INITIAL_STATUS: Status = {
  condition: 70,
  morale: 60,
  popularity: 10,
  stamina: 100,
  fatigue: 0,
};

// 상태가 경기력에 주는 영향 (GAME_RULES 3.6, FE.md 💬G26). 모든 능력치에 더하는 보정값으로 바꾼다.
// 기준값에서 1 벗어날 때마다 weight만큼 더하거나 뺀다. 피로는 from을 넘은 만큼만 깎는다
export const STATUS_EFFECT = {
  condition: { base: 70, weight: 0.14 },
  morale: { base: 60, weight: 0.09 },
  stamina: { base: 80, weight: 0.04 },
  fatigue: { from: 35, weight: 0.18 },
  // 보정값 합계의 아래·위 한계
  min: -12,
  max: 6,
};

// 경기마다 상태가 움직이는 폭 (💬G26). 컨디션은 좋은 날과 나쁜 날이 며칠씩 이어지고, 사기는 내 활약과 팀 승패를 따라간다
export const STATUS_DRIFT = {
  // 컨디션: 매 경기 -noise ~ +noise만큼 흔들리고, 평소 수준(70 + 아이템)으로 pull 비율만큼 돌아온다
  conditionNoise: 4,
  conditionPull: 0.04,
  // 피로가 경기력 저하 기준을 넘으면 넘은 만큼 컨디션의 평소 수준이 내려간다
  conditionFatigueDrag: 0.4,
  // 사기: 잘한 경기와 못한 경기, 팀 승패
  moraleGoodGame: 2,
  moraleBadGame: 2,
  moraleTeamWin: 0.3,
  moraleTeamLoss: 0.3,
  moralePull: 0.03,
};

// GAME_RULES 4.1~4.2. 훈련 횟수와 성장량은 12.2 TBD (진행 단계 중 훈련은 💬G4)
// 올스타는 정규시즌과 별도다. 인기만 높은 후보와 실력만 높은 후보 모두 기회가 있도록 7:3으로 본다 (2026-11-14).
export const ALL_STAR = {
  ovrWeight: 0.7, popularityWeight: 0.3,
  reserveScore: 61, starterScore: 73,
  minBatterGames: 20, minPitcherGames: 3,
  battingAppearances: 2, pitchingOuts: 3, maxPitchingRuns: 4,
  participationPopularity: 3, participationMorale: 2,
};

// 올스타 브레이크 이벤트. 참가하면 친선 경기 뒤 삽화 한 장면이 뜨고, 그 장면의 효과가 참가 보상을 대신한다.
// tier로 뽑히는 조건을 나눈다: highlight/flop은 친선 경기 성적, pitch는 투수 전용, fun은 누구에게나 뜨는 팬 퍼포먼스다.
// 효과 수치는 art/allstar/README.md 기획값을 따르되, 기본 참가 보상(인기 +3·사기 +2)과 비슷한 눈높이로 맞췄다.
export const ALL_STAR_EVENT_IDS = [
  "mvp", "hr_king", "hr_last", "speedgun",
  "monkey", "princess", "worst", "cheer",
  "slide_fail", "mascot_dance", "statue", "bat_flip_bonk", "karaoke", "bench_nap",
] as const;
export type AllStarEventId = (typeof ALL_STAR_EVENT_IDS)[number];

export type AllStarEventTier = "highlight" | "flop" | "pitch" | "fun";

export type AllStarEventDef = {
  id: AllStarEventId;
  image: string; // public/allstar/<image>.png
  title: string; // 결과 화면 캡션 한 줄
  popularity: number;
  morale: number;
  tier: AllStarEventTier;
  only?: "batter" | "pitcher";
  weight: number;
};

export const ALL_STAR_EVENTS: readonly AllStarEventDef[] = [
  { id: "mvp", image: "mvp", title: "올스타전 MVP! 단상에 올라 트로피를 들어올렸어요", popularity: 8, morale: 3, tier: "highlight", weight: 3 },
  { id: "hr_king", image: "hr-king", title: "홈런레이스 왕! 헬멧 위에 금관이 얹혔어요", popularity: 6, morale: 2, tier: "highlight", only: "batter", weight: 4 },
  { id: "hr_last", image: "hr-last", title: "홈런레이스 꼴찌… 헛스윙 끝에 전광판은 HR 0", popularity: 2, morale: -2, tier: "flop", only: "batter", weight: 3 },
  { id: "speedgun", image: "speedgun", title: "스피드건 12km/h. 달팽이가 공을 앞질렀어요", popularity: 3, morale: 1, tier: "pitch", only: "pitcher", weight: 2 },
  { id: "monkey", image: "monkey", title: "바나나 들고 OOK OOK! 원숭이 분장으로 등장", popularity: 5, morale: 1, tier: "fun", weight: 2 },
  { id: "princess", image: "princess", title: "티아라에 벚꽃잎까지, 공주님 등장이에요", popularity: 5, morale: 1, tier: "fun", weight: 2 },
  { id: "worst", image: "worst", title: "불꽃 마술이 터져 그을린 채 주저앉았지만 영상은 역주행", popularity: 4, morale: -3, tier: "fun", weight: 1 },
  { id: "cheer", image: "cheer", title: "메가폰을 잡고 GO! GO! 응원단장 빙의", popularity: 4, morale: 2, tier: "fun", weight: 2 },
  { id: "mascot_dance", image: "mascot-dance", title: "마스코트와 VS 댄스 배틀, 관중이 들썩여요", popularity: 4, morale: 1, tier: "fun", weight: 2 },
  { id: "statue", image: "statue", title: "LEGEND 받침대 위 동상 챌린지… 비둘기가 머리에 앉았어요", popularity: 4, morale: 1, tier: "fun", weight: 1 },
  { id: "bat_flip_bonk", image: "bat-flip-bonk", title: "멋지게 던진 배트가 떨어져 머리에 BONK!", popularity: 4, morale: -1, tier: "fun", weight: 1 },
  { id: "karaoke", image: "karaoke", title: "등장곡 열창! 관중석이 휴대폰 불빛으로 떼창해요", popularity: 4, morale: 1, tier: "fun", weight: 2 },
  { id: "slide_fail", image: "slide-fail", title: "세리머니 슬라이딩이 베이스를 한참 지나쳐 물보라만 SAFE?", popularity: 3, morale: -1, tier: "fun", weight: 1 },
  { id: "bench_nap", image: "bench-nap", title: "더그아웃 낮잠이 LIVE 화면에 잡혔어요, Zzz", popularity: 2, morale: 3, tier: "fun", weight: 1 },
];

// 2시즌 복무와 28세 입영은 게임 기획값이다. 실제 병역 자격·기간을 재현하지 않는다.
export const MILITARY = { minAge: 21, deadline: 28, seasons: 2,
  // 불펜은 투구량이 적어 WAR 누적이 작으므로 같은 역할의 활약을 비교할 때 3배로 환산한다.
  performanceWeights: { batter: 1, SP: 1, RP: 3 },
  baseChance: 0.15, perPerformance: 0.12, minChance: 0.1, maxChance: 0.85,
  // 국대는 엘리트만 뽑는다. 점수 = OVR + 반시즌 WAR(performance) × 역할 가중치. 1군 OVR 상한이 ~74라
  // OVR만으로는 nationalMinScore를 넘지 못하고, 그 시즌 상위권(대략 상위 10%) 활약이 있어야 통과한다.
  // 역할 가중치는 타자·선발·불펜의 선발률이 서로 비슷해지도록 반시즌 WAR 분포로 맞췄다 (2026-11-28 측정).
  nationalMinScore: 100, nationalPerformanceWeight: { batter: 10, SP: 14, RP: 12 },
  // 아시안게임은 부담을 완화하는 내부 밸런스. 선정 이후 참가한 선수의 우승 경로에만 적용하며 화면에 노출하지 않는다.
  asianGoldFloor: 0.7,
  nationalPopularity: 5, nationalEdge: 0,
};

export const TRADE = { interestChance: 0.65, maxOffers: 3 };

export const TRAINING = {
  perHub: 2,
  specialAtAllstar: 1,
  gain: 2,
  // 특별 훈련은 아키타입 보너스 없이 이 값이 그대로 쓰인다
  specialGain: 3.5,
  // 아키타입별 훈련 효율. 주·보조 능력치와 나머지가 뚜렷이 2배 안팎으로 차이 난다
  primaryEfficiency: 1.5,
  secondaryEfficiency: 1.3,
  otherEfficiency: 0.75,
  durabilityEfficiency: 0.3,
  fatigue: 6,
};

// 성장 공식: 성장량 = 기본값 × 나이 배율 × 잠재력 배율 × 기준선 배율
// 시뮬레이션으로 맞춘 목표: 전성기 S 약 89, B 약 86, D 약 77, 훈련을 안 하면 68 안팎, 1군 데뷔 21세 전후
export const GROWTH = {
  // 나이가 upTo세 이하일 때의 배율
  ageMultipliers: [
    { upTo: 22, multiplier: 1.3 },
    { upTo: 26, multiplier: 1.2 },
    { upTo: 29, multiplier: 1 },
    { upTo: 32, multiplier: 0.6 },
    { upTo: 35, multiplier: 0.35 },
    { upTo: 99, multiplier: 0.15 },
  ],
  // 잠재력 배율 = (최대 OVR - 현재 OVR) ÷ roomReference. 상한에 가까울수록 성장이 느려진다
  roomReference: 20,
  minRoomMultiplier: 0.1,
  maxRoomMultiplier: 1.4,
  // 시즌이 바뀔 때 내구성을 뺀 능력치가 저절로 오르는 양 (배율 적용 전)
  naturalGrowth: 1.5,
  naturalGrowthUntil: 28,
  // 나이별 성장 기준선: 시작값에서 (최대 OVR + limitMargin)까지 developmentYears에 걸쳐 올라간다.
  // 기준선을 넘은 능력치는 limitSoftness만큼 넘으면 minLimitMultiplier까지 성장이 느려진다
  limitStart: 52,
  limitMargin: 8,
  developmentYears: 11,
  limitSoftness: 10,
  minLimitMultiplier: 0.15,
  // 성장 배율이 이 값보다 낮으면 훈련 전에 "잘 오르지 않는다"고 알려 준다
  slowMultiplier: 0.35,
};

// 황혼기: 감소량 = (나이 - declineFrom + 1) × declinePerYear × 능력치별 비율
export const AGING = {
  declineFrom: 31,
  declinePerYear: 0.4,
  // 내구성은 다른 능력치보다 일찍, 천천히 줄어든다: (나이 - declineFrom + 1) × declinePerYear
  durability: { declineFrom: 26, declinePerYear: 0.25 },
  // 몸을 쓰는 능력은 빨리, 경험으로 쌓는 능력은 늦게 떨어진다
  attributeRates: {
    contact: 1,
    power: 1,
    defense: 1.1,
    speed: 1.5,
    plate_discipline: 0.6,
    velocity: 1.4,
    control: 0.8,
    stuff: 1.1,
    breaking_ball: 0.8,
    game_management: 0.5,
    durability: 0, // 위의 durability 규칙을 따른다
  },
  refusalDeclineBonus: 0.5, // 은퇴 권고를 거절할 때마다 노쇠 폭 증가 (GAME_RULES 2.4)
  refusalMoraleBonus: 15, // 처음 거절하면 사기 상승 (GAME_RULES 2.4)
};

// GAME_RULES 3.6: 피로가 높으면 부상 확률이 오르고, 내구성이 높으면 내려간다.
// 경기에 나갈 때마다 확률을 굴려서, 걸리면 정해진 경기 수만큼 결장한다.
// 시뮬레이션으로 맞춘 목표: 훈련을 쉬면 6시즌쯤에 한 번, 다 쓰면 3시즌에 두 번쯤 다친다.
export const INJURY = {
  // 피로 referenceFatigue, 내구성 referenceDurability인 타자의 경기당 부상 확률
  baseChance: 0.0055,
  referenceFatigue: 30,
  referenceDurability: 65,
  // 유효 피로 = 피로 - (내구성 - referenceDurability) × durabilityOffset
  // 내구성이 높으면 피로가 덜 쌓인 것처럼, 낮으면 더 쌓인 것처럼 계산한다
  durabilityOffset: 0.25,
  // 유효 피로가 이만큼 오르면 확률이 2배가 된다
  fatigueDoubling: 8,
  maxChance: 0.15,
  // 한 번 나갈 때의 부담. 선발은 등판이 적은 대신 한 경기의 부담이 크다.
  // 타자는 쉬는 날이 생기면서 피로가 덜 쌓여서 시즌 부상 수를 맞추려고 올렸다
  roleMultiplier: { batter: 1.45, starter: 3.5, reliever: 1.5 },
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

// 상점 규칙 (GAME_RULES 4.3 TBD). 허브마다 무작위로 몇 개만 뜨고, 시즌에 이만큼만 살 수 있다
// 선수 탭의 잠재력 강화 (💬G32). 자금과 잠재력 쿠폰은 같은 5단계·같은 실패 보정을 쓴다.
// 성공 확률 = min(100%, successRates[지금 단계] + 지금 단계에서 실패한 횟수 × failBonus). 성공하면 단계 +1, 실패 보정은 0으로.
// 성공 단계마다 훈련 기대 성장량에 trainingPerLevel을 더한다. 상한 99에서도 남은 단계는 진행한다.
// 성공하면 잠재력 상한이 자금 +moneyAmount, 쿠폰 +couponAmount (99 넘지 않음). 실패하면 단계와 상한은 그대로이고 비용(자금·쿠폰)만 쓴다.
// 자금은 시즌마다 한 번(스프링캠프·올스타 브레이크 합쳐서), 쿠폰은 가진 만큼. 쿠폰은 자금의 시즌 기회를 쓰지 않는다.
// 자금 가격 = max(minPrice, 연봉 × salaryShare) × priceGrowth^(지금 성공 단계). 실패로는 오르지 않는다.
// 쿠폰 판매는 결제가 정해지면 연다(장당 1,000원 예정)
export const POST_CAREER_RULES = { minAge: 37, maxAge: 40 };

export const POTENTIAL_SHOP = {
  // 황혼기 감소가 시작되면 상한 확장 대신 남은 능력 유지에 집중한다
  maxAge: AGING.declineFrom - 1,
  trainingPerLevel: 0.08,
  moneyAmount: 2,
  couponAmount: 3,
  minPrice: 3000,
  salaryShare: 0.5,
  priceGrowth: 1.5,
  successRates: [0.7, 0.5, 0.4, 0.25, 0.1],
  failBonus: 0.05,
};

// 고가 사치품은 사기 기본선 60에서 최대 100까지 분명한 차이를 준다 (2026-11-14).
export const LUXURY_MORALE = { sportsCar: 24, yacht: 32, villa: 40 };

export const SHOP = {
  itemsPerSeason: 1,
  minStock: 5,
  maxStock: 6,
  // 연봉이 이 값을 넘으면 아이템 가격이 오른다 (💬G27). 그 아래에서는 정가다.
  // 오르는 폭은 연봉 배수의 priceCurve 제곱이라 연봉보다 훨씬 느리게 오른다. 연봉을 아주 많이 받으면 넉넉히 살 수 있다
  priceBaseSalary: 6000,
  priceCurve: 0.5,
  // 아무리 연봉이 많아도 정가의 이 배수를 넘지 않는다. 미국 리그 스타(연봉 18억 원 안팎)도 최고급 능력치 아이템이 연봉의 4분의 1쯤이다
  priceMaxMultiplier: 3,
};

// 타자의 휴식. 주전도 시즌 내내 모든 경기에 나오지 않는다 (임시, GAME_RULES 5 TBD).
// 투수는 선발 로테이션과 불펜 등판 확률로 이미 쉰다
export const REST = {
  baseChance: 0.05,
  // 포수는 체력 부담이 커서 더 자주 쉰다
  catcherChance: 0.1,
  // 내구성이 이 값보다 1 낮으면 쉬는 날이 늘고, 1 높으면 준다
  durabilityFrom: 70,
  perDurability: 0.003,
  // 피로도가 이 값을 넘으면 1마다 쉬는 날이 는다
  fatigueFrom: 30,
  perFatigue: 0.006,
  // OVR이 리그 수준 + 이 값에 못 미치면 주전이 아니라서 1마다 벤치 날이 는다
  regularMargin: 4,
  perOvrBelowRegular: 0.03,
  minChance: 0.01,
  maxChance: 0.5,
};

// 포스트시즌 진출: 정규시즌 이 순위 안에 들면 진출 (임시 규칙, FE.md 💬G6)
// 포스트시즌 (임시, GAME_RULES 12.4 TBD). winsNeeded는 시리즈에서 먼저 이겨야 하는 수다.
// 한국·이전 일본 시즌: 5위까지 나가고, 4위와 5위가 첫 단계를 치른 뒤 이긴 팀이 3위, 2위, 1위에게 차례로 도전한다.
// 새 일본 시즌은 센트럴·퍼시픽 상위 3팀이 CS를 치르고 일본시리즈에서 만난다.
// 미국: 아메리칸·내셔널 리그에서 3위까지 나간다. 2위와 3위가 디비전시리즈를, 이긴 팀이 1위와 챔피언십시리즈를 치르고,
// 두 리그 챔피언이 월드시리즈에서 만난다
type Round = { stage: PostseasonStage; winsNeeded: number };

type PostseasonRules = {
  teams: number;
  rounds: Round[];
  // 구단이 적은 리그(대만)는 3위까지 나가서 2위·3위가 겨룬 뒤 1위와 결승을 치른다
  smallTeams: number;
  smallRounds: Round[];
  conferenceTeams: number;
  conferenceRounds: Round[];
  worldSeries: Round;
  japanRounds: Round[];
  japanSeries: Round;
};
export const POSTSEASON: PostseasonRules = {
  teams: 5,
  rounds: [
    { stage: "wild_card", winsNeeded: 2 },
    { stage: "semi_playoff", winsNeeded: 3 },
    { stage: "playoff", winsNeeded: 3 },
    { stage: "final", winsNeeded: 4 },
  ],
  smallTeams: 3,
  smallRounds: [
    { stage: "playoff", winsNeeded: 3 },
    { stage: "final", winsNeeded: 4 },
  ],
  conferenceTeams: 3,
  conferenceRounds: [
    { stage: "division_series", winsNeeded: 3 },
    { stage: "league_series", winsNeeded: 4 },
  ],
  worldSeries: { stage: "world_series", winsNeeded: 4 },
  // 일본도 각 리그 상위 3팀이 CS를 거쳐 만난다. 실제 승수 어드밴티지·무승부는 이 게임 모형에서 생략한다.
  japanRounds: [{ stage: "npb_first", winsNeeded: 2 }, { stage: "npb_final", winsNeeded: 4 }],
  japanSeries: { stage: "japan_series", winsNeeded: 4 },
};

// 진행 팝업의 기록 카드 강조 기준. good은 남색, great는 브론즈로 보인다. great는 수상 기준과 맞췄다
export const STAT_GOALS: Record<string, { good: number; great: number; lowerIsBetter?: boolean }> = {
  타율: { good: 0.3, great: 0.365 },
  안타: { good: 140, great: 190 },
  홈런: { good: 20, great: 38 },
  타점: { good: 75, great: 110 },
  도루: { good: 20, great: 47 },
  승: { good: 12, great: 22 },
  평균자책점: { good: 3, great: 2.25, lowerIsBetter: true },
  탈삼진: { good: 120, great: 215 },
  세이브: { good: 15, great: 21 },
  홀드: { good: 8, great: 11 },
};

// 비율 기록은 표본이 작으면 쉽게 튄다. 타수·아웃 수가 이만큼 쌓여야 강조한다
export const STAT_GOAL_MINIMUMS = { ab: 100, outs: 90 };

// 리그 순위표. 시즌 전력 = 구단 실력(teams.ts의 rating) + 이 범위의 무작위 값. 전력 0.05 차이면 승률이 0.05 벌어진다
export const STANDINGS = {
  maxStrengthPercent: 3,
  // 화면에 보이는 구단 평균 OVR = 리그 기준값(LEAGUE_RULES.teamOvr) + 실력 × 이 값 (실력 0.05면 OVR +2.5).
  // 리그 안의 차이보다 리그 사이의 차이가 커서 리그끼리 겹치지 않는다
  ovrPerRating: 50,
};

// GAME_RULES 6. 이벤트 빈도는 TBD다. 시즌당 2번 안팎이 목표
export const EVENT_RULES = {
  chancePerGame: 0.02,
  minGap: 25,
  maxPerSeason: 3,
  // 관련 값이 기준보다 1 높으면 성공 확률이 이만큼 오른다
  skillBase: 60,
  skillPerPoint: 0.005,
  minChance: 0.05,
  maxChance: 0.95,
};

// 경기 시뮬레이션의 리그 평균 비율 (타석당). 능력치가 League OVR보다 높을수록 유리하게 조정된다
// WAR(대체 선수 대비 승리 기여). 리그 평균 선수와 비교한 득점에 대체 선수 보정을 더하고, runsPerWin 점마다 1승으로 센다.
// 타격은 wOBA 가중치로 센다. 리그 평균 타자는 SIM.rates대로 치므로 평균 wOBA도 거기서 나온다.
// 포지션 보정은 144경기 기준이고 수비가 어려운 자리일수록 크다. 투수는 실점률을 리그 평균(측정값)과 비교한다
export const WAR = {
  // 가상 리그의 중립 구장 기준. 실제 구장·리그 득점 자료가 아닌 게임 wRC+ 모형에만 쓴다.
  leagueRunsPerPa: 0.12,
  runsPerWin: 10,
  wobaWeights: { bb: 0.69, single: 0.89, double: 1.27, triple: 1.62, hr: 2.1 },
  wobaScale: 1.15,
  positionRuns: { C: 11, "1B": -11, "2B": 2, "3B": 2, SS: 7, LF: -7, CF: 2, RF: -7 },
  // 대체 선수와의 차이: 타자는 600타석에 20점, 투수는 9이닝에 선발 1점·불펜 0.5점
  replacementRunsPerPa: 20 / 600,
  replacementRa9: { SP: 1, RP: 0.5 },
  // 리그 평균 투수(능력치 = League OVR)의 9이닝당 실점. 선발 4.17·불펜 4.06을 쟀다 (2026-11-14)
  leagueRa9: 4.15,
};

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
  // OVR이 오르면 기록이 눈에 띄게 달라지도록 맞췄다. 컨택은 타율에, 파워는 홈런에 크게 드러난다.
  // 강점 능력치가 그 기록에 확실히 드러나도록 맞췄다 (💬G37, 2026-11-14 측정). 리그 평균 선수(능력치 = League OVR)는 배율 1이라 그대로다.
  // 바꾼 값(이전): 타자 bb 65(90)·single 120(130), 투수 kByStuff 160(그대로)·kByVelocity 140(210)·bb 85(110)·hitsByBreaking 175(190),
  // 새 값 hitsByVelocity 700: 빠른 공은 삼진뿐 아니라 맞혀도 약한 타구가 돼서 안타도 조금 줄인다
  batterScales: {
    bb: 65,
    so: 60,
    soByDiscipline: 120,
    hr: 26,
    triple: 30,
    double: 100,
    single: 120,
    singleBySpeed: 320,
  },
  pitcherScales: {
    kByStuff: 160,
    kByVelocity: 140,
    bb: 85,
    hrByStuff: 56,
    hrByManagement: 80,
    hitsByBreaking: 175,
    hitsByStuff: 250,
    hitsByVelocity: 700,
  },
  // 수비. 포지션마다 경기당 수비 기회(평균)와 기회 하나에서 실책이 나올 확률이 다르다.
  // 호수비 확률도 같은 값에서 출발해서, 능력치가 리그 평균이면 실책과 호수비 수가 비슷해진다.
  // 수비 능력치가 리그보다 scale만큼 높으면 실책은 절반, 호수비는 2배가 된다. 호수비와 실책은 runValue 확률로 실점 하나를 막거나 내준다
  defense: {
    chances: { C: 7.5, "1B": 8.5, "2B": 4.8, "3B": 2.8, SS: 4.5, LF: 2.0, CF: 2.6, RF: 2.1 },
    errorRate: { C: 0.008, "1B": 0.006, "2B": 0.016, "3B": 0.045, SS: 0.03, LF: 0.016, CF: 0.012, RF: 0.016 },
    scale: 55,
    runValue: 0.75,
  },
  runsPerGame: 4.5,
  // 구단 전력 차이가 득점에 주는 영향. 전력이 0.05 앞서면 우리 팀 득점은 그 배만큼 늘고 상대 득점은 준다
  edgeRuns: 1.4,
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

// 시즌 목표의 구단주 인센티브 (💬G38). 금액 = 연봉 × rates[목표], minBonus~maxBonus(만 원) 안으로 자른다.
// 어려운 목표일수록 비율이 크다. 시즌마다 목표 하나만 고르고 고친 뒤에는 바꿀 수 없어서 일반 목표는 연봉의 8~12%, 도전 목표는 25%다.
// 퓨처스는 경기·타석이 적고 상대가 약해서 쌓는 기록 목표를 futuresRate만큼 낮춘다
export const GOAL_INCENTIVE = {
  minBonus: 300,
  maxBonus: 30000,
  futuresRate: 0.6,
  // 2026-11-14: KBO 고정 능력치 90·32시드 도전 달성은 타자 7·선발 12·불펜 3회(G45).
  // 목표를 어렵게 고른 만큼 보상 비율은 일반의 약 2~3배로 제한한다.
  challenge: { minBonus: 1000, maxBonus: 60000, hits: 200, starterStrikeouts: 230, relieverStrikeouts: 75 },
  rates: {
    hits_200: 0.25,
    so_230: 0.25,
    so_75_rp: 0.25,
    hr_25: 0.12,
    hits_160: 0.1,
    avg_300: 0.12,
    sb_25: 0.08,
    wins_12: 0.1,
    so_150: 0.1,
    era_300: 0.12,
    saves_25: 0.12,
    holds_15: 0.08,
    era_250: 0.1,
  } as Record<string, number>,
};
