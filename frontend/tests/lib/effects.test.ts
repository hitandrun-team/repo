import { describe, expect, it } from "vitest";
import { createGame } from "@/engine";
import { describeEffect } from "@/lib/effects";
import { BATTER } from "../engine/helpers";

const { player } = createGame("effects", BATTER);

describe("효과 문장", () => {
  it("능력치와 상태 변화를 이어 쓴다", () => {
    expect(describeEffect({ attributes: { power: 2 }, status: { fatigue: 8, morale: -3 } }, player)).toBe(
      "파워 +2 · 피로도 +8 · 사기 -3",
    );
  });

  it("시즌 내내 가는 효과를 구분해서 보여 준다", () => {
    expect(describeEffect({ season: { condition: 10 } }, player)).toBe("시즌 내내 컨디션 +10");
    expect(describeEffect({ season: { morale: 5 } }, player)).toBe("시즌 내내 사기 +5");
    expect(describeEffect({ season: { recovery: 0.2 } }, player)).toBe("경기당 피로 회복 +0.2");
  });

  it("주 능력치는 아키타입에 맞는 이름으로 보여 준다", () => {
    expect(describeEffect({ focus: 1 }, player)).toBe("컨택 +1");
  });

  it("자금과 훈련 횟수를 보여 준다", () => {
    expect(describeEffect({ money: 1500 }, player)).toBe("자금 +1,500만 원");
    expect(describeEffect({ money: -500, trainings: 1 }, player)).toBe("자금 -500만 원 · 훈련 +1회");
  });

  it("빈 효과는 빈 문장이다", () => {
    expect(describeEffect({}, player)).toBe("");
  });
});
