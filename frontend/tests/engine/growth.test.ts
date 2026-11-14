import { describe, expect, it } from "vitest";
import { AGING, ATTRIBUTE, GROWTH, TRAINING } from "@/content/tuning";
import { createGame, getAttribute, step, type GameState } from "@/engine";
import { ageMultiplier, developmentLimit, limitMultiplier, potentialMultiplier } from "@/engine/progression/growth";
import { trainingOutlook } from "@/engine/progression/growth";
import { applyAging } from "@/engine/progression/aging";
import { createRng } from "@/engine/rng/rng";
import { BATTER, advance, fixedFirstTeamPlayer, playCareer, nextAction } from "./helpers";

type Career = { potential: string; peak: number; peakAge: number; at40: number };

function careers(count: number, train: boolean): Career[] {
  const result: Career[] = [];
  for (let i = 0; i < count; i++) {
    let state = createGame(`growth-${i}`, BATTER);
    if (train) {
      state = playCareer(state);
    } else {
      while (state.careerStatus === "active") {
        state = state.pendingDecision ? step(state, nextAction(state)) : advance(state);
      }
    }
    const best = state.history.reduce((a, b) => (b.ovrEnd > a.ovrEnd ? b : a));
    result.push({
      potential: state.player.potential,
      peak: best.ovrEnd,
      peakAge: best.age,
      at40: state.history.find((season) => season.age === 40)!.ovrEnd,
    });
  }
  return result;
}

function average(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// 같은 선수의 능력치 하나를 훈련했을 때 평균 증가량
function averageGain(
  age: number,
  value: number,
  action: "train" | "special_training",
  attribute: "contact" | "plate_discipline" | "speed" | "durability",
) {
  let total = 0;
  const count = 400;
  for (let i = 0; i < count; i++) {
    const base: GameState = { ...fixedFirstTeamPlayer(BATTER, `gain-${i}`, value), age, phase: "allstar", specialTrainingsLeft: 1 };
    const trained = step(base, { type: action, attribute });
    total += getAttribute(trained.player, attribute) - getAttribute(base.player, attribute);
  }
  return total / count;
}

describe("성장 공식의 배율", () => {
  it("나이가 들수록 줄어든다", () => {
    const ages = [19, 24, 28, 31, 34, 40].map(ageMultiplier);
    expect([...ages].sort((a, b) => b - a)).toEqual(ages);
    expect(ageMultiplier(19)).toBeGreaterThan(ageMultiplier(40) * 5);
  });

  it("최대 OVR까지 남은 거리가 멀수록 크고, 범위를 벗어나지 않는다", () => {
    const near = fixedFirstTeamPlayer(BATTER, "room", 90).player;
    const far = fixedFirstTeamPlayer(BATTER, "room", 50).player;
    const capped = { ...near, potentialCap: 90 };
    const open = { ...far, potentialCap: 99 };
    expect(potentialMultiplier(open)).toBe(GROWTH.maxRoomMultiplier);
    expect(potentialMultiplier(capped)).toBe(GROWTH.minRoomMultiplier);
  });
});

describe("나이별 성장 기준선", () => {
  it("나이가 들수록, 잠재력이 높을수록 높다", () => {
    expect(developmentLimit(25, 90)).toBeGreaterThan(developmentLimit(19, 90));
    expect(developmentLimit(25, 97)).toBeGreaterThan(developmentLimit(25, 80));
  });

  it("기준선 아래는 그대로, 넘어서면 성장이 줄어든다", () => {
    const limit = developmentLimit(18, 90);
    expect(limitMultiplier(limit - 1, 18, 90)).toBe(1);
    expect(limitMultiplier(limit + GROWTH.limitSoftness / 2, 18, 90)).toBeCloseTo(0.5, 5);
    expect(limitMultiplier(limit + 50, 18, 90)).toBe(GROWTH.minLimitMultiplier);
  });

  it("첫 시즌에 훈련 5번을 한 능력치에 몰아줘도 72를 넘지 않는다", () => {
    for (let i = 0; i < 200; i++) {
      let state = createGame(`pump-${i}`, BATTER);
      state = step(step(state, { type: "train", attribute: "contact" }), { type: "train", attribute: "contact" });
      state = advance(state);
      state = step(step(state, { type: "train", attribute: "contact" }), { type: "train", attribute: "contact" });
      state = step(state, { type: "special_training", attribute: "contact" });
      expect(getAttribute(state.player, "contact")).toBeLessThanOrEqual(72);
    }
  });
});

describe("내구성", () => {
  it("높게 시작하고 나이가 들수록 줄어든다", () => {
    const start = createGame("durable", BATTER);
    expect(getAttribute(start.player, "durability")).toBeGreaterThanOrEqual(ATTRIBUTE.initialDurability - ATTRIBUTE.durabilityNoise);

    // 마사지 같은 시즌 이벤트가 내구성을 올리는 효과와 자연 노쇠를 분리한다.
    const old = structuredClone(start), rng = createRng(123);
    for (let age = start.age + 1; age <= 40; age++) { old.age = age; applyAging(old, rng); }
    expect(getAttribute(old.player, "durability")).toBeLessThanOrEqual(getAttribute(start.player, "durability") - 15);
  });

  it("훈련으로는 거의 오르지 않는다", () => {
    expect(averageGain(25, 50, "train", "durability")).toBeLessThan(averageGain(25, 50, "train", "speed") / 2);
    expect(averageGain(25, 50, "special_training", "durability")).toBeLessThan(averageGain(25, 50, "special_training", "speed") / 2);
  });
});

describe("훈련 증가량", () => {
  it("일반 훈련은 어릴수록 많이 오른다", () => {
    expect(averageGain(20, 50, "train", "speed")).toBeGreaterThan(averageGain(34, 50, "train", "speed") * 2);
  });

  it("주·보조 능력치와 나머지는 일반 훈련 효율 차이가 뚜렷하다", () => {
    const other = averageGain(25, 50, "train", "speed");
    expect(averageGain(25, 50, "train", "contact")).toBeGreaterThan(other * 1.7);
    expect(averageGain(25, 50, "train", "contact")).toBeLessThan(other * 2.3);
    expect(averageGain(25, 50, "train", "plate_discipline")).toBeGreaterThan(other * 1.5);
  });

  it("특별 훈련은 아키타입 보너스 없이 어떤 능력치든 같은 양이 오른다", () => {
    const primary = averageGain(25, 50, "special_training", "contact");
    const other = averageGain(25, 50, "special_training", "speed");
    expect(Math.abs(primary - other)).toBeLessThan(0.3);
    expect(TRAINING.specialGain).toBeGreaterThan(TRAINING.gain);
  });
});

describe("커리어 곡선", () => {
  const trained = careers(200, true);

  it("잠재력이 높을수록 전성기가 높다 (S·A > B·C > D)", () => {
    const peak = (grades: string[]) => average(trained.filter((c) => grades.includes(c.potential)).map((c) => c.peak));
    expect(peak(["S", "A"])).toBeGreaterThan(peak(["B", "C"]) + 1.5);
    expect(peak(["B", "C"])).toBeGreaterThan(peak(["D"]) + 5);
  });

  it("전성기는 20대 후반에서 30대 초반이다", () => {
    const age = average(trained.map((c) => c.peakAge));
    expect(age).toBeGreaterThan(27);
    expect(age).toBeLessThan(34);
  });

  it("훈련을 안 하면 전성기가 크게 낮다", () => {
    expect(average(trained.map((c) => c.peak))).toBeGreaterThan(average(careers(60, false).map((c) => c.peak)) + 12);
  });

  it("황혼기가 지나면 능력치가 떨어진다", () => {
    expect(average(trained.map((c) => c.peak - c.at40))).toBeGreaterThan(8);
  });

  it("황혼기에는 스피드가 선구안보다 빨리 떨어진다", () => {
    expect(AGING.attributeRates.speed).toBeGreaterThan(AGING.attributeRates.plate_discipline);
    const start = { ...fixedFirstTeamPlayer(BATTER, "decline", 80), age: 37, phase: "wrap_up" as const };
    const next = step(start, { type: "advance" });
    const lost = (key: "speed" | "plate_discipline") => getAttribute(start.player, key) - getAttribute(next.player, key);
    expect(lost("speed")).toBeGreaterThan(lost("plate_discipline"));
  });
});

describe("훈련 전망", () => {
  const player = (potentialCap: number, value: number) => {
    const base = fixedFirstTeamPlayer(BATTER, "outlook", value);
    return { ...base.player, potentialCap };
  };

  it("여유가 있으면 보통이다", () => {
    expect(trainingOutlook(player(95, 50), "contact", 22)).toBe("normal");
  });

  it("어린 나이에 능력치가 너무 높거나 최대 OVR에 가까우면 잘 오르지 않는다고 알린다", () => {
    expect(trainingOutlook(player(95, 90), "contact", 19)).toBe("slow");
    expect(trainingOutlook(player(90, 89), "contact", 28)).toBe("slow");
  });

  it("나이가 많으면 잘 오르지 않는다고 알린다", () => {
    expect(trainingOutlook(player(95, 70), "contact", 37)).toBe("slow");
  });

  it("최대 OVR에 닿으면 막혔다고 알린다", () => {
    expect(trainingOutlook(player(80, 90), "contact", 28)).toBe("blocked");
  });
});
