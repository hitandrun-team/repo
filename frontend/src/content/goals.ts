// 시즌 목표 (FE.md 💬G36). 스프링캠프에서 하나 고르고, 진행도를 보여 준다. 보상은 없고 기록과 연출에만 쓴다.
// 목표치는 1군 기준이고, 퓨처스는 futuresRate만큼, 리그는 AWARD_LEAGUE_SCALE만큼 고친다

import type { AwardStat } from "./awards";

export type GoalRole = "batter" | "starter" | "reliever";
export type GoalStat = Extract<AwardStat, "hr" | "hits" | "rbi" | "sb" | "avg" | "wins" | "so" | "saves" | "holds" | "era">;

// min: 비율 기록(타율·평균자책점)은 이만큼 뛰어야 목표로 친다 (타석 또는 아웃)
export type SeasonGoal = { code: string; role: GoalRole; stat: GoalStat; target: number; label: string; min?: number };

export const GOALS: SeasonGoal[] = [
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

// 퓨처스에서는 경기·타석이 적고 상대가 약해서 쌓는 기록 목표를 낮춘다
export const GOAL_FUTURES_RATE = 0.6;

export function findGoal(code: string): SeasonGoal | undefined {
  return GOALS.find((goal) => goal.code === code);
}
