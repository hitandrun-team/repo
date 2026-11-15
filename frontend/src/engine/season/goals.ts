import { AWARD_LEAGUE_SCALE } from "@/content/awards";
import { findGoal, type SeasonGoal } from "@/content/goals";
import { leagueOf } from "@/content/teams";
import { GOAL_INCENTIVE } from "@/content/tuning";
import { avg, era, regularBatting, regularPitching } from "@/lib/stats";
import { EngineError } from "../errors";
import type { GameState, SplitLines } from "../model/types";
import type { Level } from "../model/values";
import { currentContract } from "./seasonSimulator";
import { isHighSchool } from "./highSchool";

// 이 선수가 고를 수 있는 목표의 역할
export function goalRole(state: GameState): "batter" | "starter" | "reliever" {
  if (state.player.playerType === "batter") return "batter";
  return state.player.position === "SP" ? "starter" : "reliever";
}

// 시즌 목표는 프로 시즌의 스프링캠프에서 한 번만 고른다
export function canChooseGoal(state: GameState): boolean {
  return !["active", "sangmu"].includes(state.military?.status ?? "") && !isHighSchool(state) && state.phase === "preseason" && !state.season.goal && state.careerStatus === "active";
}

// 목표치: 리그 배율로 고치고, 퓨처스는 쌓는 기록만 낮춘다
export function goalTarget(goal: SeasonGoal, level: Level, teamCode: string): number {
  const scaled = goal.target * (AWARD_LEAGUE_SCALE[leagueOf(teamCode)][goal.stat] ?? 1);
  if (goal.stat === "avg") return Math.round(scaled * 1000) / 1000;
  if (goal.stat === "era") return Math.round(scaled * 100) / 100;
  return Math.max(1, Math.round(scaled * (level === "futures" ? GOAL_INCENTIVE.futuresRate : 1)));
}

// 비율 기록 목표가 인정되려면 채워야 하는 타석·아웃
export function goalMinimum(goal: SeasonGoal, level: Level): number {
  return Math.round((goal.min ?? 0) * (level === "futures" ? GOAL_INCENTIVE.futuresRate : 1));
}

// 정규시즌 기록으로 목표를 이뤘는지 (포스트시즌은 세지 않는다)
export function goalMet(goal: SeasonGoal, lines: SplitLines, level: Level, teamCode: string): boolean {
  const target = goalTarget(goal, level, teamCode);
  const batting = regularBatting(lines);
  const pitching = regularPitching(lines);
  if (goal.stat === "avg") return batting.pa >= goalMinimum(goal, level) && (avg(batting) ?? 0) >= target;
  if (goal.stat === "era") return pitching.outs >= goalMinimum(goal, level) && (era(pitching) ?? 99) <= target;
  const value = goal.stat === "wins" || goal.stat === "so" || goal.stat === "saves" || goal.stat === "holds" ? pitching[goal.stat] : batting[goal.stat];
  return value >= target;
}

// 구단주가 약속하는 인센티브 (만 원, 100만 원 단위). 고를 때의 연봉으로 정한다
export function goalBonus(state: GameState, goal: SeasonGoal): number {
  const salary = state.contracts.length > 0 ? currentContract(state).salary : 0;
  const raw = salary * (GOAL_INCENTIVE.rates[goal.code] ?? 0);
  const limits = goal.difficulty === "challenge" ? GOAL_INCENTIVE.challenge : GOAL_INCENTIVE;
  return Math.round(Math.min(limits.maxBonus, Math.max(limits.minBonus, raw)) / 100) * 100;
}

// 고르면 그 시즌의 약속으로 고정된다. 금액도 이때 정해서 시즌 결산까지 바뀌지 않는다
export function chooseGoal(draft: GameState, code: string): void {
  const goal = findGoal(code);
  if (!goal || goal.role !== goalRole(draft)) throw new EngineError("고를 수 없는 목표입니다.");
  if (!canChooseGoal(draft)) throw new EngineError("시즌 목표는 스프링캠프에서 한 번만 고를 수 있습니다.");
  draft.season.goal = goal.code;
  draft.season.goalBonus = goalBonus(draft, goal);
}

// 시즌 결산에서 한 번 판정해 지급한다. finishSeason이 시즌마다 한 번만 돌아서 다시 지급되지 않는다
export function payGoalBonus(draft: GameState): number {
  const goal = draft.season.goal ? findGoal(draft.season.goal) : undefined;
  if (!goal || !goalMet(goal, draft.season, draft.level, draft.teamCode)) return 0;
  const bonus = draft.season.goalBonus ?? 0;
  draft.money += bonus;
  return bonus;
}
