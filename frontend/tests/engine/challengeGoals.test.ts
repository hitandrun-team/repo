import { describe, expect, it } from "vitest";
import { GOALS, findGoal } from "@/content/goals";
import { step } from "@/engine";
import { goalBonus, goalMet, goalRole, goalTarget } from "@/engine/season/goals";
import { createSave, parseSave } from "@/storage/saveFile";
import { BATTER, STARTER, RELIEVER, fixedFirstTeamPlayer, playToWrapUp } from "./helpers";

describe("도전 시즌 목표", () => {
  it("역할마다 도전 목표가 하나 있고 일반 목표보다 큰 보상을 약속한다", () => {
    for (const input of [BATTER, STARTER, RELIEVER]) {
      const game = fixedFirstTeamPlayer(input, "challenge", 80);
      const choices = GOALS.filter((goal) => goal.role === goalRole(game));
      const hard = choices.filter((goal) => goal.difficulty === "challenge");
      expect(hard).toHaveLength(1);
      for (const normal of choices.filter((goal) => !goal.difficulty)) expect(goalBonus(game, hard[0])).toBeGreaterThan(goalBonus(game, normal));
      const chosen = step(game, { type: "choose_goal", goal: hard[0].code });
      const parsed = parseSave(JSON.stringify(createSave(input, [{ type: "choose_goal", goal: hard[0].code }], chosen)));
      expect(parsed.ok).toBe(true);
      if (parsed.ok) expect(parsed.save.state.season.goal).toBe(hard[0].code);
    }
  });

  it("타자 도전 목표의 보상은 실제 목표치 경계에서만 달성한다", () => {
    const game = playToWrapUp(fixedFirstTeamPlayer(BATTER, "challenge-boundary", 80));
    const goal = findGoal("hits_200")!;
    const record = structuredClone(game.history[0]);
    const line = record.batting!.first_half!;
    delete record.batting!.second_half;
    delete record.batting!.postseason;
    line.hits = goalTarget(goal, "first_team", record.teamCode) - 1;
    expect(goalMet(goal, record, "first_team", record.teamCode)).toBe(false);
    line.hits++;
    expect(goalMet(goal, record, "first_team", record.teamCode)).toBe(true);
  });
});
