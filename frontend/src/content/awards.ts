// 수상 목록. 리그에 다른 선수 기록이 없어서 "기준을 넘으면 받는 상"으로 만들었다.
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
  | "outs"
  | "era"
  | "wins"
  | "saves"
  | "holds"
  | "so"
  // 팀이 가을야구권이면 1 (KBO·NPB는 5위, MLB는 지구 3위 안)
  | "contender";

export type AwardCondition = { stat: AwardStat; min?: number; max?: number };

export type AwardContent = {
  code: string;
  name: string;
  level: Level;
  role: "batter" | "pitcher";
  // 어느 기록으로 판단할지. 없으면 정규시즌
  scope?: "postseason";
  // 1군에서 뛴 첫 시즌에만 받는다
  rookie?: boolean;
  // 여러 묶음 중 하나만 만족하면 받는다. 묶음 안의 조건은 모두 만족해야 한다
  conditions: AwardCondition[][];
  effect: Effect;
};

// 규정 타석, 규정 이닝(아웃 수)
const QUALIFIED_PA = 446;
const QUALIFIED_OUTS = 432;

// 기준은 훈련을 다 쓴 1군 시즌 측정값에서 상위 5~15%에 맞췄다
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
    ],
    effect: { money: 5000, status: { popularity: 10 } },
  },
  {
    code: "mvp_pitcher",
    name: "리그 MVP",
    level: "first_team",
    role: "pitcher",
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
    conditions: [
      [
        { stat: "avg", min: 0.375 },
        { stat: "pa", min: QUALIFIED_PA },
      ],
    ],
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "most_hits",
    name: "최다안타상",
    level: "first_team",
    role: "batter",
    conditions: [[{ stat: "hits", min: 195 }]],
    effect: { money: 1000, status: { popularity: 3 } },
  },
  {
    code: "home_run_king",
    name: "홈런왕",
    level: "first_team",
    role: "batter",
    conditions: [[{ stat: "hr", min: 42 }]],
    effect: { money: 1500, status: { popularity: 6 } },
  },
  {
    code: "rbi_king",
    name: "타점왕",
    level: "first_team",
    role: "batter",
    conditions: [[{ stat: "rbi", min: 115 }]],
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "stolen_base_king",
    name: "도루왕",
    level: "first_team",
    role: "batter",
    conditions: [[{ stat: "sb", min: 52 }]],
    effect: { money: 1000, status: { popularity: 4 } },
  },
  {
    code: "era_title",
    name: "평균자책점상",
    level: "first_team",
    role: "pitcher",
    conditions: [
      [
        { stat: "era", max: 2.1 },
        { stat: "outs", min: QUALIFIED_OUTS },
      ],
    ],
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "most_wins",
    name: "다승왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[{ stat: "wins", min: 23 }]],
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "strikeout_king",
    name: "탈삼진왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[{ stat: "so", min: 220 }]],
    effect: { money: 1000, status: { popularity: 4 } },
  },
  {
    code: "save_king",
    name: "세이브왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[{ stat: "saves", min: 23 }]],
    effect: { money: 1500, status: { popularity: 5 } },
  },
  {
    code: "hold_king",
    name: "홀드왕",
    level: "first_team",
    role: "pitcher",
    conditions: [[{ stat: "holds", min: 12 }]],
    effect: { money: 1000, status: { popularity: 3 } },
  },
  {
    code: "best_nine_batter",
    name: "베스트 나인",
    level: "first_team",
    role: "batter",
    conditions: [
      [
        { stat: "ops", min: 1.1 },
        { stat: "pa", min: QUALIFIED_PA },
      ],
      [
        { stat: "avg", min: 0.36 },
        { stat: "pa", min: QUALIFIED_PA },
      ],
    ],
    effect: { money: 1000, status: { popularity: 4 } },
  },
  {
    code: "best_nine_pitcher",
    name: "베스트 나인",
    level: "first_team",
    role: "pitcher",
    conditions: [
      [
        { stat: "era", max: 2.3 },
        { stat: "outs", min: QUALIFIED_OUTS },
      ],
      [
        { stat: "saves", min: 20 },
        { stat: "era", max: 2.5 },
      ],
    ],
    effect: { money: 1000, status: { popularity: 4 } },
  },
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
  NPB: { avg: 0.94, ops: 0.93, hr: 0.87, rbi: 0.91, hits: 0.94, sb: 0.97, era: 1.11, wins: 0.96, so: 0.96 },
  MLB: { avg: 0.88, ops: 0.87, hr: 0.77, rbi: 0.85, hits: 0.89, sb: 0.93, era: 1.23, wins: 0.93, so: 0.91 },
};

export function findAward(code: string): AwardContent | undefined {
  return AWARDS.find((award) => award.code === code);
}
