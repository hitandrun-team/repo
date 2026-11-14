import { describe, expect, it } from "vitest";
import { createCareer, createGame, step } from "@/engine";
import { preparationReminders } from "@/lib/preparation";
import { BATTER } from "../engine/helpers";

describe("진행 전 준비 안내", () => {
  it("훈련을 다 해도 미선택 목표와 아직 볼 수 있는 상점을 알려 준다", () => {
    const game = createGame("prepare", BATTER);
    game.money = 100000; game.trainingsLeft = 0; game.specialTrainingsLeft = 0;
    expect(preparationReminders(game, false)).toEqual({ unused: 0, missingGoal: true, remindShop: true });
    const chosen = step(game, { type: "choose_goal", goal: "hits_160" });
    expect(preparationReminders(chosen, true)).toEqual({ unused: 0, missingGoal: false, remindShop: false });
  });

  it("살 수 있는 아이템이 없으면 상점 확인을 강요하지 않는다", () => {
    const game = createGame("prepare", BATTER); game.money = 0;
    expect(preparationReminders(game, false).remindShop).toBe(false);
  });

  it("고교 시절에는 프로 상점과 시즌 목표 안내가 없다", () => {
    const game = createCareer("school-prepare", BATTER);
    expect(preparationReminders(game, false)).toEqual({ unused: game.trainingsLeft + game.specialTrainingsLeft, missingGoal: false, remindShop: false });
  });
});
