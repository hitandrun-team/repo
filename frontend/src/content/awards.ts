// 수상 목록. 리그에 다른 선수 기록이 없어서, 타이틀은 "그 시즌 1위 경쟁자"의 기록을 뽑아 내 기록과 비교한다 (race).
// MVP·신인왕·포스트시즌 MVP·퓨처스 상은 기준을 넘으면 받는다.
// 종류, 기준, 상금은 임시다 (GAME_RULES 8 TBD). 코드 없이 항목을 추가할 수 있다.

import type { Effect } from "@/engine/model/types";
import type { Level } from "@/engine/model/values";
import type { LeagueCode } from "./teams";

export type AwardStat =
  | "pa"
  | "avg"
  | "ops"
  | "hr"
  | "rbi"
  | "sb"
  | "hits"
  // 타자 WAR (lib/stats batterWar)
  | "war"
  // 수비 지수: 리그 평균 수비수보다 (호수비 − 실책)이 얼마나 많은지, 포지션의 평균 실책 수 대비 비율 (lib/stats defenseIndex)
  | "defense"
  | "outs"
  | "era"
  | "wins"
  | "saves"
  | "holds"
  | "so"
  // 팀이 가을야구권이면 1 (KBO·NPB는 5위, MLB는 지구 3위 안)
  | "contender";

export type AwardCondition = { stat: AwardStat; min?: number; max?: number };

// 타이틀 경쟁. 시즌마다 1위 경쟁자의 기록을 leader ± spread 언저리에서 뽑는다 (평균자책점은 낮을수록 좋다).
// 경쟁자 기록도 리그 배율(AWARD_LEAGUE_SCALE)을 따른다
export type AwardRaceRule = { stat: AwardStat; leader: number; spread: number };

export type AwardContent = {
  code: string;
  name: string;
  level: Level;
  role: "batter" | "pitcher";
  // 이 리그에서만 준다. 없으면 모든 리그
  leagues?: LeagueCode[];
  // 어느 기록으로 판단할지. 없으면 정규시즌
  scope?: "postseason";
  // 1군에서 뛴 첫 시즌에만 받는다
  rookie?: boolean;
  // 여러 묶음 중 하나만 만족하면 받는다. 묶음 안의 조건은 모두 만족해야 한다. race가 있으면 여기에는 출전 기준만 둔다
  conditions: AwardCondition[][];
  race?: AwardRaceRule;
  effect: Effect;
};

// 규정 타석, 규정 이닝(아웃 수)
export const QUALIFIED_PA = 446;
export const QUALIFIED_OUTS = 432;

type AwardRule = Pick<AwardContent, "conditions" | "race" | "effect">;

// 기준은 같고 이름만 리그마다 다른 1군 상들. { 코드: [이름, 리그] }
function positionAwards(
  role: AwardContent["role"],
  names: Record<string, [string, LeagueCode[]]>,
  rule: AwardRule,
): AwardContent[] {
  return Object.entries(names).map(([code, [name, leagues]]) => ({ code, name, level: "first_team", role, leagues, ...rule }));
}

// 기준과 경쟁자 기록은 훈련을 다 쓴 1군 시즌 측정값에 맞췄다
export const AWARDS: AwardContent[] = [
  {
    code: "mvp_batter",
    name: "리그 MVP",
    level: "first_team",
    role: "batter",
    conditions: [
      [
        { stat: "ops", min: 1.18 },
        { stat: "pa", min: QUALIFIED_PA },
        { stat: "contender", min: 1 },
      ],
      [
        { stat: "avg", min: 0.4 },
        { stat: "pa", min: QUALIFIED_PA },
        { stat: "contender", min: 1 },
      ],
      // 수비까지 더한 승리 기여. OPS 1.18 코너 외야수와 비슷한 값이라, 수비 좋은 유격수·포수는 OPS가 조금 낮아도 받는다
      [
        { stat: "war", min: 10 },
        { stat: "pa", min: QUALIFIED_PA },
        { stat: "contender", min: 1 },
      ],
    ],
    effect: { money: 5000, status: { popularity: 10 } },
  },
  {
    code: "mvp_pitcher",
    name: "리그 MVP",
    level: "first_team",
    role: "pitcher",
    leagues: ["KBO", "NPB", "CPBL"],
    conditions: [
      [
        { stat: "era", max: 2.0 },
        { stat: "wins", min: 20 },
        { stat: "contender", min: 1 },
      ],
      [
        { stat: "saves", min: 24 },
        { stat: "era", max: 1.7 },
        { stat: "contender", min: 1 },
      ],
    ],
    effect: { money: 5000, status: { popularity: 10 } },
  },
  // 게임에서는 MLB 투수의 대표 개인상을 MVP 대신 사이영상으로 둔다 (실제 MVP의 투수 자격을 뜻하지 않는다).
  {
    code: "cy_young",
    name: "사이영상",
    level: "first_team",
    role: "pitcher",
    leagues: ["MLB"],
    conditions: [
      [
        { stat: "era", max: 2.5 },
        { stat: "wins", min: 16 },
        { stat: "outs", min: QUALIFIED_OUTS },
      ],
      [
        { stat: "saves", min: 28 },
        { stat: "era", max: 1.9 },
      ],
    ],
    effect: { money: 4000, status: { popularity: 8 } },
  },
  // 일본 최고 선발투수상. 선발로 많이 이기고 많이 잡아야 한다
  {
    code: "sawamura",
    name: "사와무라상",
    level: "first_team",
    role: "pitcher",
    leagues: ["NPB"],
    conditions: [
      [
        { stat: "era", max: 2.5 },
        { stat: "wins", min: 15 },
        { stat: "so", min: 150 },
        { stat: "outs", min: QUALIFIED_OUTS },
      ],
    ],
    effect: { money: 4000, status: { popularity: 8 } },
  },
  {
    code: "hank_aaron",
    name: "행크 애런상",
    level: "first_team",
    role: "batter",
    leagues: ["MLB"],
    conditions: [[{ stat: "pa", min: QUALIFIED_PA }]],
    race: { stat: "ops", leader: 1.13, spread: 0.045 },
    effect: { money: 2000, status: { popularity: 6 } },
  },
  {
    code: "reliever_of_year",
    name: "올해의 구원투수상",
    level: "first_team",
    role: "pitcher",
    leagues: ["MLB"],
    conditions: [
      [{ stat: "outs", min: 150 }, { stat: "era", max: 2.4 }, { stat: "saves", min: 22 }],
      [{ stat: "outs", min: 180 }, { stat: "era", max: 2.0 }, { stat: "holds", min: 15 }],
    ],
    effect: { money: 2000, status: { popularity: 6 } },
  },
  {
    code: "rookie_batter",
    name: "신인왕",
    level: "first_team",
    role: "batter",
    rookie: true,
    conditions: [
      [
        { stat: "avg", min: 0.285 },
        { stat: "pa", min: 300 },
      ],
      [
        { stat: "ops", min: 0.78 },
        { stat: "pa", min: 300 },
      ],
    ],
    effect: { money: 2000, status: { popularity: 8 } },
  },
  {
    code: "rookie_pitcher",
    name: "신인왕",
    level: "first_team",
    role: "pitcher",
    rookie: true,
    conditions: [
      [
        { stat: "era", max: 3.3 },
        { stat: "outs", min: 120 },
      ],
    ],
    effect: { money: 2000, status: { popularity: 8 } },
  },
  {
    code: "batting_title",
    name: "타격왕",
    level: "first_team",
    role: "batter",
    conditions: [[{ stat: "pa", min: QUALIFIED_PA }]],
    race: { stat: "avg", leader: 0.365, spread: 0.012 },
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "most_hits",
    name: "최다안타상",
    level: "first_team",
    role: "batter",
    conditions: [[]],
    race: { stat: "hits", leader: 190, spread: 8 },
    effect: { money: 1000, status: { popularity: 3 } },
  },
  {
    code: "home_run_king",
    name: "홈런왕",
    level: "first_team",
    role: "batter",
    conditions: [[]],
    race: { stat: "hr", leader: 38, spread: 4 },
    effect: { money: 1500, status: { popularity: 6 } },
  },
  {
    code: "rbi_king",
    name: "타점왕",
    level: "first_team",
    role: "batter",
    conditions: [[]],
    race: { stat: "rbi", leader: 110, spread: 8 },
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "stolen_base_king",
    name: "도루왕",
    level: "first_team",
    role: "batter",
    conditions: [[]],
    race: { stat: "sb", leader: 47, spread: 6 },
    effect: { money: 1000, status: { popularity: 4 } },
  },
  {
    code: "era_title",
    name: "평균자책점상",
    level: "first_team",
    role: "pitcher",
    conditions: [[{ stat: "outs", min: QUALIFIED_OUTS }]],
    race: { stat: "era", leader: 2.25, spread: 0.2 },
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "most_wins",
    name: "다승왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[]],
    race: { stat: "wins", leader: 22, spread: 1.5 },
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "strikeout_king",
    name: "탈삼진왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[]],
    race: { stat: "so", leader: 215, spread: 12 },
    effect: { money: 1000, status: { popularity: 4 } },
  },
  {
    code: "save_king",
    name: "세이브왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[]],
    race: { stat: "saves", leader: 21, spread: 3 },
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "hold_king",
    name: "홀드왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[]],
    race: { stat: "holds", leader: 11, spread: 2 },
    effect: { money: 1000, status: { popularity: 3 } },
  },
  // 포지션별 최고 선수. 이름이 리그마다 다르다: 한국 골든글러브, 일본·대만 베스트 나인, 미국 실버 슬러거(타자만)
  ...positionAwards("batter", { best_nine_batter: ["베스트 나인", ["NPB", "CPBL"]], golden_glove_kbo_batter: ["골든글러브", ["KBO"]], silver_slugger: ["실버 슬러거", ["MLB"]] }, {
    conditions: [[{ stat: "pa", min: QUALIFIED_PA }]],
    race: { stat: "ops", leader: 1.03, spread: 0.05 },
    effect: { money: 1000, status: { popularity: 4 } },
  }),
  ...positionAwards("pitcher", { best_nine_pitcher: ["베스트 나인", ["NPB", "CPBL"]], golden_glove_kbo_pitcher: ["골든글러브", ["KBO"]] }, {
    conditions: [[{ stat: "outs", min: QUALIFIED_OUTS }], [{ stat: "saves", min: 20 }]],
    race: { stat: "era", leader: 2.35, spread: 0.2 },
    effect: { money: 1000, status: { popularity: 4 } },
  }),
  // 수비 최고 선수: 한국 수비상, 일본·대만 골든 글러브, 미국 골드 글러브. 수비 지수로 겨룬다
  ...positionAwards("batter", { defense_award_kbo: ["수비상", ["KBO"]], golden_glove: ["골든 글러브", ["NPB", "CPBL"]], gold_glove: ["골드 글러브", ["MLB"]] }, {
    conditions: [[{ stat: "pa", min: QUALIFIED_PA }]],
    race: { stat: "defense", leader: 0.75, spread: 0.2 },
    effect: { money: 1000, status: { popularity: 4 } },
  }),
  {
    code: "postseason_mvp_batter",
    name: "포스트시즌 MVP",
    level: "first_team",
    role: "batter",
    scope: "postseason",
    conditions: [
      [
        { stat: "ops", min: 1.2 },
        { stat: "pa", min: 15 },
      ],
    ],
    effect: { money: 2000, status: { popularity: 6 } },
  },
  {
    code: "postseason_mvp_pitcher",
    name: "포스트시즌 MVP",
    level: "first_team",
    role: "pitcher",
    scope: "postseason",
    conditions: [
      [
        { stat: "era", max: 0.9 },
        { stat: "outs", min: 18 },
      ],
      [
        { stat: "saves", min: 2 },
        { stat: "era", max: 1.5 },
      ],
    ],
    effect: { money: 2000, status: { popularity: 6 } },
  },
  {
    code: "futures_batting_title",
    name: "퓨처스 타격상",
    level: "futures",
    role: "batter",
    conditions: [
      [
        { stat: "avg", min: 0.31 },
        { stat: "pa", min: 300 },
      ],
    ],
    effect: { money: 300, status: { popularity: 2 } },
  },
  {
    code: "futures_era_title",
    name: "퓨처스 투수상",
    level: "futures",
    role: "pitcher",
    conditions: [
      [
        { stat: "era", max: 2.9 },
        { stat: "outs", min: 120 },
      ],
    ],
    effect: { money: 300, status: { popularity: 2 } },
  },
];

// 리그별 기록 기준 배율. NPB와 MLB는 상대 수준이 높아서 같은 능력치라도 기록이 낮게 나온다.
// OVR 99 선수가 어느 리그에서든 비슷한 확률로 상을 받도록, 그 선수의 리그별 평균 기록 비율만큼 기준을 고친다.
// 타석·이닝 같은 출전 기준과 가을야구권 조건은 그대로다. 측정값이라 SIM을 바꾸면 다시 잰다 (tests/engine/awards.test.ts)
export const AWARD_LEAGUE_SCALE: Record<LeagueCode, Partial<Record<AwardStat, number>>> = {
  KBO: {},
  // 대만은 한국보다 OVR 4만큼 쉬워서 기록이 오른다. OVR 75 선수를 두 리그에서 25시즌씩 돌려 잰 비율이다 (2026-11-09)
  CPBL: { avg: 1.03, ops: 1.04, hr: 1.07, rbi: 1.04, hits: 1.03, sb: 1.01, era: 0.92, wins: 1.04, so: 1.07, war: 1.17 },
  NPB: { avg: 0.94, ops: 0.93, hr: 0.87, rbi: 0.91, hits: 0.94, sb: 0.97, era: 1.11, wins: 0.96, so: 0.96, war: 0.88 },
  MLB: { avg: 0.88, ops: 0.87, hr: 0.77, rbi: 0.85, hits: 0.89, sb: 0.93, era: 1.23, wins: 0.93, so: 0.91, war: 0.72 },
};

// 타이틀을 놓쳤을 때의 어림 순위 (FE.md 💬G29). 1위 경쟁자와의 차이가 그 타이틀 spread의 이 배수만큼 벌어질 때마다 한 계단 내려간다.
// 리그의 다른 선수 기록은 만들지 않으므로 실제 순위가 아니라 차이로 어림한 값이다. 이 순위를 넘으면 "순위권 밖"으로 보여 준다
export const AWARD_RANK = { step: 0.5, limit: 10 };

export function findAward(code: string): AwardContent | undefined {
  return AWARDS.find((award) => award.code === code);
}

export const MLB_CELEBRATION_AWARDS = new Set([
  "mvp_batter", "mvp_pitcher", "cy_young", "gold_glove", "silver_slugger",
  "rookie_batter", "rookie_pitcher",
]);

// 카드의 대표 수상 표시 순서. 실측 확률 대신 주요 개인상·일회성 수상·부문상·기록 타이틀 순으로 둔다.
// 수상 판정·상금·카드 등급에는 쓰지 않는다.
export const CAREER_AWARD_GROUPS: readonly (readonly string[])[] = [
  ["mvp_batter", "mvp_pitcher", "cy_young", "sawamura"],
  ["rookie_batter", "rookie_pitcher", "postseason_mvp_batter", "postseason_mvp_pitcher"],
  ["hank_aaron", "reliever_of_year", "silver_slugger", "gold_glove", "golden_glove_kbo_batter", "golden_glove_kbo_pitcher", "best_nine_batter", "best_nine_pitcher", "defense_award_kbo", "golden_glove"],
  ["batting_title", "most_hits", "home_run_king", "rbi_king", "stolen_base_king", "era_title", "most_wins", "strikeout_king", "save_king", "hold_king"],
  ["futures_batting_title", "futures_era_title"],
];
export const CAREER_AWARD_LEAGUES: readonly LeagueCode[] = ["MLB", "NPB", "KBO", "CPBL"];
