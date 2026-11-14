import { findGoal } from "@/content/goals";
import { EngineError } from "../errors";
import type { GameState } from "../model/types";
import { isHighSchool } from "./highSchool";

// 이 선수가 고를 수 있는 목표의 역할
export function goalRole(state: GameState): "batter" | "starter" | "reliever" {
  if (state.player.playerType === "batter") return "batter";
  return state.player.position === "SP" ? "starter" : "reliever";
}

// 시즌 목표는 프로 시즌의 스프링캠프에서 한 번만 고른다
export function canChooseGoal(state: GameState): boolean {
  return !isHighSchool(state) && state.phase === "preseason" && !state.season.goal && state.careerStatus === "active";
}

export function chooseGoal(draft: GameState, code: string): void {
  const goal = findGoal(code);
  if (!goal || goal.role !== goalRole(draft)) throw new EngineError("고를 수 없는 목표입니다.");
  if (!canChooseGoal(draft)) throw new EngineError("시즌 목표는 스프링캠프에서 한 번만 고를 수 있습니다.");
  draft.season.goal = goal.code;
}
