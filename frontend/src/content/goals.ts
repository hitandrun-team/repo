// 시즌 목표 (FE.md 💬G36, 💬G38). 스프링캠프에서 하나 고르면 그 시즌의 구단주 약속으로 고정된다.
// 목표치는 1군 기준이고, 퓨처스는 GOAL_INCENTIVE.futuresRate만큼, 리그는 AWARD_LEAGUE_SCALE만큼 고친다.
// 판정: 정규시즌 기록만 센다(포스트시즌 제외). 시즌 결산(포스트시즌까지 끝난 뒤)에 한 번 판정하고, 달성하면 그때 지급한다.
// 인센티브 금액은 tuning.ts의 GOAL_INCENTIVE에 있다

import { GOAL_INCENTIVE } from "./tuning";
import type { AwardStat } from "./awards";

export type GoalRole = "batter" | "starter" | "reliever";
export type GoalStat = Extract<AwardStat, "hr" | "hits" | "rbi" | "sb" | "avg" | "wins" | "so" | "saves" | "holds" | "era">;

// min: 비율 기록(타율·평균자책점)은 이만큼 뛰어야 목표로 친다 (타석 또는 아웃)
export type SeasonGoal = { code: string; role: GoalRole; stat: GoalStat; target: number; label: string; min?: number; difficulty?: "challenge" };

export const GOALS: SeasonGoal[] = [
  { code: "hits_200", role: "batter", stat: "hits", target: GOAL_INCENTIVE.challenge.hits, label: "안타", difficulty: "challenge" },
  { code: "so_230", role: "starter", stat: "so", target: GOAL_INCENTIVE.challenge.starterStrikeouts, label: "탈삼진", difficulty: "challenge" },
  { code: "so_75_rp", role: "reliever", stat: "so", target: GOAL_INCENTIVE.challenge.relieverStrikeouts, label: "탈삼진", difficulty: "challenge" },
  { code: "hr_25", role: "batter", stat: "hr", target: 25, label: "홈런" },
  { code: "hits_160", role: "batter", stat: "hits", target: 160, label: "안타" },
  { code: "avg_300", role: "batter", stat: "avg", target: 0.3, label: "타율", min: 400 },
  { code: "sb_25", role: "batter", stat: "sb", target: 25, label: "도루" },
  { code: "wins_12", role: "starter", stat: "wins", target: 12, label: "승" },
  { code: "so_150", role: "starter", stat: "so", target: 150, label: "탈삼진" },
  { code: "era_300", role: "starter", stat: "era", target: 3.0, label: "평균자책점", min: 360 },
  { code: "saves_25", role: "reliever", stat: "saves", target: 25, label: "세이브" },
  { code: "holds_15", role: "reliever", stat: "holds", target: 15, label: "홀드" },
  { code: "era_250", role: "reliever", stat: "era", target: 2.5, label: "평균자책점", min: 150 },
];

export function findGoal(code: string): SeasonGoal | undefined {
  return GOALS.find((goal) => goal.code === code);
}
