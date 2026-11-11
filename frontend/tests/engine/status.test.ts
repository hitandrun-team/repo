import { describe, expect, it } from "vitest";
import { INITIAL_STATUS, STATUS_EFFECT } from "@/content/tuning";
import { statusEffects, type Status } from "@/engine";
import { statusShift } from "@/engine/match/performance";
import type { MatchResult } from "@/engine/match/matchSimulator";
import { emptyBattingLine } from "@/engine/model/lines";
import { createRng, seedToState } from "@/engine/rng/rng";
import { statusAfterGame } from "@/engine/season/status";

const usual: Status = { condition: STATUS_EFFECT.condition.base, morale: STATUS_EFFECT.morale.base, popularity: 10, stamina: STATUS_EFFECT.stamina.base, fatigue: 0 };

const quiet: MatchResult = { appeared: true, teamWon: true, batting: { ...emptyBattingLine(), games: 1, pa: 4, ab: 3, hits: 1, bb: 1 } };

// 같은 상태에서 여러 경기를 따로 치른 뒤의 평균 (난수 영향을 줄인다)
function averageAfter(status: Status, result: MatchResult, key: keyof Status): number {
  let sum = 0;
  for (let i = 0; i < 400; i++) sum += statusAfterGame(createRng(seedToState(`status-${i}`)), status, result, "first_team", {})[key];
  return sum / 400;
}

describe("상태가 경기력에 주는 영향 (💬G26)", () => {
  it("모두 평소 수준이면 보정이 없고, 부분의 합이 전체다", () => {
    expect(statusEffects(usual)).toEqual({ condition: 0, morale: 0, stamina: 0, fatigue: -0, total: 0 });
    const effects = statusEffects({ ...usual, condition: 85, morale: 50, fatigue: 50 });
    expect(effects.condition).toBeGreaterThan(0);
    expect(effects.morale).toBeLessThan(0);
    expect(effects.fatigue).toBeLessThan(0);
    expect(effects.total).toBeCloseTo(effects.condition + effects.morale + effects.stamina + effects.fatigue);
    expect(statusShift({ ...usual, condition: 85 })).toBe(effects.condition);
  });

  it("컨디션이 좋은 날과 나쁜 날의 차이가 능력치 3 이상으로 벌어진다", () => {
    const good = statusShift({ ...INITIAL_STATUS, condition: 85, morale: 72 });
    const bad = statusShift({ ...INITIAL_STATUS, condition: 55, morale: 55, fatigue: 45 });
    expect(good - bad).toBeGreaterThan(3);
  });

  it("피로는 기준을 넘은 만큼만 깎고, 합계는 한계를 넘지 않는다", () => {
    expect(statusEffects({ ...usual, fatigue: STATUS_EFFECT.fatigue.from }).fatigue).toBeCloseTo(0);
    expect(statusEffects({ ...usual, fatigue: STATUS_EFFECT.fatigue.from + 10 }).fatigue).toBeCloseTo(-10 * STATUS_EFFECT.fatigue.weight);
    expect(statusShift({ ...usual, condition: 30, morale: 20, stamina: 0, fatigue: 100 })).toBe(STATUS_EFFECT.min);
    expect(statusShift({ ...usual, condition: 100, morale: 100, stamina: 100 })).toBe(STATUS_EFFECT.max);
  });
});

describe("경기 뒤 상태 변화 (💬G26)", () => {
  it("잘한 경기와 팀 승리는 사기를 올리고, 못한 경기와 패배는 내린다", () => {
    const great: MatchResult = { appeared: true, teamWon: true, batting: { ...emptyBattingLine(), games: 1, pa: 4, ab: 4, hits: 3, hr: 1 } };
    const awful: MatchResult = { appeared: true, teamWon: false, batting: { ...emptyBattingLine(), games: 1, pa: 4, ab: 4, hits: 0 } };
    const after = (result: MatchResult) => statusAfterGame(createRng(seedToState("morale")), usual, result, "first_team", {}).morale;
    expect(after(great)).toBeGreaterThan(after(quiet));
    expect(after(quiet)).toBeGreaterThan(after({ ...quiet, teamWon: false }));
    expect(after({ ...quiet, teamWon: false })).toBeGreaterThan(after(awful));
  });

  it("컨디션은 평소 수준으로 돌아가려 하고, 피로가 쌓이면 그 수준이 내려간다", () => {
    expect(averageAfter({ ...usual, condition: 50 }, quiet, "condition")).toBeGreaterThan(50);
    expect(averageAfter({ ...usual, condition: 90 }, quiet, "condition")).toBeLessThan(90);
    const fresh = averageAfter(usual, quiet, "condition");
    const tired = averageAfter({ ...usual, fatigue: 70 }, quiet, "condition");
    expect(tired).toBeLessThan(fresh);
    // 컨디션 아이템은 평소 수준을 올린다
    let boosted = 0;
    for (let i = 0; i < 400; i++) boosted += statusAfterGame(createRng(seedToState(`status-${i}`)), usual, quiet, "first_team", { condition: 15 }).condition;
    expect(boosted / 400).toBeGreaterThan(fresh);
  });
});
